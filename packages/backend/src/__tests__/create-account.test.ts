import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it, vi } from 'vitest';
import { createAccount, parseOptions } from '../../scripts/create-account.mjs';

const ACCOUNT_ID = '44444444-4444-4444-8444-444444444444';
const OTHER_ID = '55555555-5555-4555-8555-555555555555';
const options = {
  userPoolId: 'us-east-1_pool',
  tableName: 'digitize-account',
  email: 'a@example.com',
};

/** Fake clients over an in-memory account table and user pool. */
function fakes(accounts: Record<string, string> = {}, logins: Record<string, string> = {}) {
  const cognito = {
    send: vi.fn(async (command: unknown) => {
      if (command instanceof AdminGetUserCommand) {
        const sub = logins[command.input.Username!];
        if (!sub) {
          throw Object.assign(new Error('no such user'), { name: 'UserNotFoundException' });
        }
        return { UserAttributes: [{ Name: 'sub', Value: sub }] };
      }
      if (command instanceof AdminCreateUserCommand) {
        return { User: { Attributes: [{ Name: 'sub', Value: 'sub-new' }] } };
      }
      throw new Error('unexpected command');
    }),
  };
  const ddb = {
    send: vi.fn(async (command: unknown) => {
      if (command instanceof GetCommand) {
        const id = command.input.Key!.account_id as string;
        return accounts[id] ? { Item: { account_id: id, cognito_sub: accounts[id] } } : {};
      }
      if (command instanceof ScanCommand) {
        const sub = command.input.ExpressionAttributeValues![':sub'];
        return {
          Items: Object.entries(accounts)
            .filter(([, linked]) => linked === sub)
            .map(([account_id]) => ({ account_id })),
        };
      }
      return {};
    }),
  };
  const writes = () =>
    ddb.send.mock.calls
      .map(([command]) => command)
      .filter((c) => c instanceof PutCommand || c instanceof UpdateCommand)
      .map((c) => (c as PutCommand | UpdateCommand).input);
  const loginsCreated = () =>
    cognito.send.mock.calls.filter(([c]) => c instanceof AdminCreateUserCommand);
  return { clients: { cognito, ddb, newId: () => ACCOUNT_ID }, writes, loginsCreated };
}

describe('create-account script (FR1.1)', () => {
  it('creates the login and the account together', async () => {
    const { clients, writes, loginsCreated } = fakes();

    await expect(createAccount(clients, options)).resolves.toEqual({
      action: 'created',
      accountId: ACCOUNT_ID,
      sub: 'sub-new',
      loginCreated: true,
    });
    expect(loginsCreated()).toHaveLength(1);
    expect(writes()).toEqual([
      expect.objectContaining({ Item: { account_id: ACCOUNT_ID, cognito_sub: 'sub-new' } }),
    ]);
  });

  it('links an existing login without creating one', async () => {
    const { clients, writes, loginsCreated } = fakes({}, { 'a@example.com': 'sub-a' });

    await expect(createAccount(clients, options)).resolves.toMatchObject({
      action: 'created',
      loginCreated: false,
    });
    expect(loginsCreated()).toHaveLength(0);
    expect(writes()).toEqual([
      expect.objectContaining({ Item: { account_id: ACCOUNT_ID, cognito_sub: 'sub-a' } }),
    ]);
  });

  it('re-links an account to a new login, keeping its id', async () => {
    const { clients, writes } = fakes({ [ACCOUNT_ID]: 'sub-old' });

    await expect(
      createAccount(clients, { ...options, accountId: ACCOUNT_ID }),
    ).resolves.toMatchObject({ action: 'relinked', accountId: ACCOUNT_ID, sub: 'sub-new' });
    expect(writes()).toEqual([
      expect.objectContaining({
        Key: { account_id: ACCOUNT_ID },
        ExpressionAttributeValues: { ':sub': 'sub-new' },
      }),
    ]);
  });

  it('changes nothing when the account already has that login', async () => {
    const { clients, writes } = fakes({ [ACCOUNT_ID]: 'sub-a' }, { 'a@example.com': 'sub-a' });

    await expect(
      createAccount(clients, { ...options, accountId: ACCOUNT_ID }),
    ).resolves.toMatchObject({ action: 'unchanged' });
    expect(writes()).toEqual([]);
  });

  it.each([
    ['creating', undefined],
    ['re-linking', ACCOUNT_ID],
  ])('refuses a login linked to another account when %s', async (_label, accountId) => {
    const { clients, writes } = fakes(
      { [ACCOUNT_ID]: 'sub-old', [OTHER_ID]: 'sub-a' },
      { 'a@example.com': 'sub-a' },
    );

    await expect(createAccount(clients, { ...options, accountId })).rejects.toThrow(
      `already linked to account ${OTHER_ID}`,
    );
    expect(writes()).toEqual([]);
  });

  it('refuses an unknown account id before creating a login', async () => {
    const { clients, writes, loginsCreated } = fakes();

    await expect(createAccount(clients, { ...options, accountId: ACCOUNT_ID })).rejects.toThrow(
      `No account ${ACCOUNT_ID}`,
    );
    expect(loginsCreated()).toHaveLength(0);
    expect(writes()).toEqual([]);
  });

  it('reads the command line and rejects an empty account id', () => {
    const argv = ['--user-pool-id', 'pool', '--email', 'a@example.com'];

    expect(parseOptions(argv, {})).toEqual({
      userPoolId: 'pool',
      email: 'a@example.com',
      accountId: undefined,
      tableName: 'digitize-account',
    });
    expect(() => parseOptions([...argv, '--account-id', ''], {})).toThrow('--account-id');
  });
});
