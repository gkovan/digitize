import { GetCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { describe, expect, it } from 'vitest';
import { migrateData, parseOptions } from '../../scripts/migrate-data.mjs';

const ACCOUNT_ID = '11111111-1111-4111-8111-111111111111';
const options = {
  accountId: ACCOUNT_ID,
  customerTable: 'digitize-customer',
  accountTable: 'digitize-account',
  apply: true,
};

/** Two pages of customers: one already owned, two ownerless. */
function fakeDdb({ accountExists = true, updateError }: { accountExists?: boolean; updateError?: Error } = {}) {
  const updates: any[] = [];
  return {
    updates,
    async send(command: any): Promise<any> {
      if (command instanceof GetCommand) {
        return accountExists ? { Item: { account_id: ACCOUNT_ID } } : {};
      }
      if (command instanceof ScanCommand) {
        return command.input.ExclusiveStartKey
          ? { Items: [{ customer_id: 'c3' }] }
          : {
              Items: [
                { customer_id: 'c1', created_at: '2026-01-01', owner_id: 'other' },
                { customer_id: 'c2', created_at: '2026-01-02' },
              ],
              LastEvaluatedKey: { customer_id: 'c2' },
            };
      }
      if (command instanceof UpdateCommand) {
        if (updateError) throw updateError;
        updates.push(command.input);
        return {};
      }
      throw new Error('unexpected command');
    },
  };
}

describe('migrateData', () => {
  it('gives every ownerless customer to the account and leaves owned ones', async () => {
    const ddb = fakeDdb();
    const result = await migrateData({ ddb }, options);
    expect(ddb.updates.map((u) => u.Key.customer_id)).toEqual(['c2', 'c3']);
    expect(ddb.updates[0].ConditionExpression).toContain('attribute_not_exists(owner_id)');
    expect(result).toEqual({
      total: 3,
      alreadyOwned: 1,
      toAssign: 2,
      assigned: 2,
      missingCreatedAt: ['c3'],
    });
  });

  it('writes nothing without apply', async () => {
    const ddb = fakeDdb();
    const result = await migrateData({ ddb }, { ...options, apply: false });
    expect(ddb.updates).toEqual([]);
    expect(result.toAssign).toBe(2);
  });

  it('refuses an account that does not exist', async () => {
    const ddb = fakeDdb({ accountExists: false });
    await expect(migrateData({ ddb }, options)).rejects.toThrow(/No account/);
    expect(ddb.updates).toEqual([]);
  });

  it('skips a customer that changed, and stops on any other error', async () => {
    const changed = Object.assign(new Error('changed'), { name: 'ConditionalCheckFailedException' });
    expect((await migrateData({ ddb: fakeDdb({ updateError: changed }) }, options)).assigned).toBe(0);
    await expect(
      migrateData({ ddb: fakeDdb({ updateError: new Error('boom') }) }, options),
    ).rejects.toThrow('boom');
  });

  it('requires a UUID account ID and defaults to reporting only', () => {
    expect(() => parseOptions([], {})).toThrow(/--account-id/);
    expect(parseOptions(['--account-id', ACCOUNT_ID], {}).apply).toBe(false);
  });
});
