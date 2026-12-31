/**
 * One-off move of existing data to per-provider ownership.
 *
 * The only change to existing records is `owner_id` on `digitize-customer`.
 * Requests, items and download links belong to a provider through their
 * customer, so they are left as they are. Customers that already have an owner
 * are never changed, so the script is safe to run again.
 *
 *   node packages/backend/scripts/migrate-data.mjs --account-id <uuid>          # report only
 *   node packages/backend/scripts/migrate-data.mjs --account-id <uuid> --apply  # write
 *
 * Deploy first and create the account with create-account.mjs. Uses the active
 * AWS profile and region. `--customer-table` defaults to CUSTOMER_TABLE or
 * `digitize-customer`, `--account-table` to ACCOUNT_TABLE or `digitize-account`.
 */

import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function scanCustomers(ddb, tableName) {
  const customers = [];
  let lastKey;
  do {
    const out = await ddb.send(
      new ScanCommand({ TableName: tableName, ConsistentRead: true, ExclusiveStartKey: lastKey }),
    );
    customers.push(...(out.Items ?? []));
    lastKey = out.LastEvaluatedKey;
  } while (lastKey);
  return customers;
}

/** Gives every ownerless customer to `accountId`. Writes only when `apply` is true. */
export async function migrateData({ ddb }, options) {
  const { accountId, customerTable, accountTable, apply } = options;

  const account = await ddb.send(
    new GetCommand({
      TableName: accountTable,
      Key: { account_id: accountId },
      ConsistentRead: true,
    }),
  );
  if (!account.Item) {
    throw new Error(`No account ${accountId} in ${accountTable}`);
  }

  const customers = await scanCustomers(ddb, customerTable);
  const ownerless = customers.filter((c) => !c.owner_id);
  const result = {
    total: customers.length,
    alreadyOwned: customers.length - ownerless.length,
    toAssign: ownerless.length,
    assigned: 0,
    // The customer list is sorted on created_at; records without it never show in it.
    missingCreatedAt: ownerless.filter((c) => !c.created_at).map((c) => c.customer_id),
  };
  if (!apply) return result;

  for (const customer of ownerless) {
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: customerTable,
          Key: { customer_id: customer.customer_id },
          UpdateExpression: 'SET owner_id = :owner',
          ConditionExpression: 'attribute_exists(customer_id) AND attribute_not_exists(owner_id)',
          ExpressionAttributeValues: { ':owner': accountId },
        }),
      );
      result.assigned += 1;
    } catch (error) {
      // Changed since the scan: someone else owns or removed it.
      if (error.name !== 'ConditionalCheckFailedException') throw error;
    }
  }
  return result;
}

/** Reads and validates the command line. Throws on a missing or malformed value. */
export function parseOptions(argv, env = process.env) {
  const { values } = parseArgs({
    args: argv,
    options: {
      'account-id': { type: 'string' },
      'customer-table': { type: 'string' },
      'account-table': { type: 'string' },
      apply: { type: 'boolean', default: false },
    },
  });
  const accountId = values['account-id']?.trim().toLowerCase();
  if (!accountId || !UUID_RE.test(accountId)) {
    throw new Error('--account-id is required and must be a UUID');
  }
  return {
    accountId,
    customerTable: values['customer-table'] ?? env.CUSTOMER_TABLE ?? 'digitize-customer',
    accountTable: values['account-table'] ?? env.ACCOUNT_TABLE ?? 'digitize-account',
    apply: values.apply,
  };
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  const result = await migrateData({ ddb }, options);
  console.log(`Customers in ${options.customerTable}: ${result.total}`);
  console.log(`Already owned (unchanged): ${result.alreadyOwned}`);
  if (options.apply) {
    console.log(`Assigned to account ${options.accountId}: ${result.assigned} of ${result.toAssign}`);
  } else {
    console.log(`Would assign to account ${options.accountId}: ${result.toAssign}`);
    console.log('Nothing was written. Run again with --apply to write.');
  }
  if (result.missingCreatedAt.length > 0) {
    console.log(
      `Without created_at, so missing from the customer list: ${result.missingCreatedAt.join(', ')}`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Failed: ${error.message}`);
    process.exit(1);
  });
}
