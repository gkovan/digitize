import { DynamoDBDocumentClient, GetCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findAccountBySub, getAccount, listCustomersByOwner } from '../lib/repo.js';

function stubSend(): ReturnType<typeof vi.fn> {
  return vi.spyOn(DynamoDBDocumentClient.prototype, 'send') as unknown as ReturnType<typeof vi.fn>;
}

beforeEach(() => {
  vi.stubEnv('CUSTOMER_TABLE', 'digitize-customer');
  vi.stubEnv('REQUEST_TABLE', 'digitize-service-request');
  vi.stubEnv('ITEM_TABLE', 'digitize-item');
  vi.stubEnv('LINK_TABLE', 'digitize-download-link');
  vi.stubEnv('ACCOUNT_TABLE', 'digitize-account');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('accounts (FR2.1)', () => {
  const account = { account_id: 'account-a', cognito_sub: 'sub-a' };

  it('gets an account by its id', async () => {
    const send = stubSend().mockResolvedValue({ Item: account });

    await expect(getAccount('account-a')).resolves.toEqual(account);
    const command = send.mock.calls[0]![0] as GetCommand;
    expect(command).toBeInstanceOf(GetCommand);
    expect(command.input).toEqual({
      TableName: 'digitize-account',
      Key: { account_id: 'account-a' },
    });
  });

  it('finds the account of a login through the sub index', async () => {
    const send = stubSend().mockResolvedValue({ Items: [account] });

    await expect(findAccountBySub('sub-a')).resolves.toEqual(account);
    expect((send.mock.calls[0]![0] as QueryCommand).input).toMatchObject({
      TableName: 'digitize-account',
      IndexName: 'cognito_sub-index',
      KeyConditionExpression: 'cognito_sub = :sub',
      ExpressionAttributeValues: { ':sub': 'sub-a' },
    });
  });

  it.each([
    ['none', []],
    ['more than one', [account, { account_id: 'account-b', cognito_sub: 'sub-a' }]],
  ])('returns nothing when the login has %s', async (_label, items) => {
    stubSend().mockResolvedValue({ Items: items });

    await expect(findAccountBySub('sub-a')).resolves.toBeUndefined();
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('listCustomersByOwner (FR2.2)', () => {
  it('queries the owner index newest first and follows pagination', async () => {
    const send = vi.spyOn(DynamoDBDocumentClient.prototype, 'send') as unknown as ReturnType<
      typeof vi.fn
    >;
    send
      .mockResolvedValueOnce({
        Items: [{ customer_id: 'newer' }],
        LastEvaluatedKey: { customer_id: 'newer' },
      })
      .mockResolvedValueOnce({ Items: [{ customer_id: 'older' }] });

    const customers = await listCustomersByOwner('provider-a');

    expect(customers.map((c) => c.customer_id)).toEqual(['newer', 'older']);
    expect(send).toHaveBeenCalledTimes(2);
    const [first, second] = send.mock.calls.map((call) => call[0] as QueryCommand);
    expect(first).toBeInstanceOf(QueryCommand);
    expect(first!.input).toMatchObject({
      TableName: 'digitize-customer',
      IndexName: 'owner_id-index',
      KeyConditionExpression: 'owner_id = :oid',
      ExpressionAttributeValues: { ':oid': 'provider-a' },
      ScanIndexForward: false,
    });
    expect(second!.input.ExclusiveStartKey).toEqual({ customer_id: 'newer' });
  });
});
