/**
 * Manages provider accounts: the only writer of the `digitize-account` table.
 *
 * Create a provider (the login is created, or an existing unlinked one is used):
 *   node packages/backend/scripts/create-account.mjs --user-pool-id <id> --email <email>
 *
 * Re-link an account to another login, keeping its customers:
 *   node packages/backend/scripts/create-account.mjs --user-pool-id <id> --email <email> \
 *     --account-id <uuid>
 *
 * Uses the active AWS profile and region. `--user-pool-id` defaults to
 * USER_POOL_ID, `--table` to ACCOUNT_TABLE or `digitize-account`.
 */

import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import {
  AdminCreateUserCommand,
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function subOf(attributes, email) {
  const sub = attributes?.find((attribute) => attribute.Name === 'sub')?.Value;
  if (!sub) {
    throw new Error(`Cognito returned no sub for ${email}`);
  }
  return sub;
}

/** The `sub` of an existing login, or undefined when there is none. */
async function findLogin(cognito, userPoolId, email) {
  try {
    const out = await cognito.send(
      new AdminGetUserCommand({ UserPoolId: userPoolId, Username: email }),
    );
    return subOf(out.UserAttributes, email);
  } catch (error) {
    if (error.name === 'UserNotFoundException') return undefined;
    throw error;
  }
}

/** Creates the login; Cognito emails the temporary password. */
async function createLogin(cognito, userPoolId, email) {
  const out = await cognito.send(
    new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
      ],
    }),
  );
  return subOf(out.User?.Attributes, email);
}

/**
 * IDs of the accounts linked to a login. A consistent scan of the small account
 * table, so an account written a moment ago is seen (the index can lag).
 */
async function accountIdsForSub(ddb, tableName, sub) {
  const ids = [];
  let lastKey;
  do {
    const out = await ddb.send(
      new ScanCommand({
        TableName: tableName,
        FilterExpression: 'cognito_sub = :sub',
        ExpressionAttributeValues: { ':sub': sub },
        ConsistentRead: true,
        ExclusiveStartKey: lastKey,
      }),
    );
    ids.push(...(out.Items ?? []).map((item) => item.account_id));
    lastKey = out.LastEvaluatedKey;
  } while (lastKey);
  return ids;
}

async function requireAccount(ddb, tableName, accountId) {
  const out = await ddb.send(
    new GetCommand({
      TableName: tableName,
      Key: { account_id: accountId },
      ConsistentRead: true,
    }),
  );
  if (!out.Item) {
    throw new Error(`No account ${accountId} in ${tableName}`);
  }
}

/**
 * Without `accountId`, creates an account for the login. With it, re-links that
 * account to the login. Refuses a login already linked to another account.
 */
export async function createAccount({ cognito, ddb, newId = randomUUID }, options) {
  const { userPoolId, tableName, email, accountId } = options;
  // Checked first, so a mistyped ID does not leave a new login behind.
  if (accountId) {
    await requireAccount(ddb, tableName, accountId);
  }

  let sub = await findLogin(cognito, userPoolId, email);
  const loginCreated = sub === undefined;
  if (loginCreated) {
    sub = await createLogin(cognito, userPoolId, email);
  } else {
    const linked = await accountIdsForSub(ddb, tableName, sub);
    const other = linked.find((id) => id !== accountId);
    if (other) {
      throw new Error(`The login ${email} is already linked to account ${other}`);
    }
    if (linked.length > 0) {
      return { action: 'unchanged', accountId, sub, loginCreated };
    }
  }

  if (accountId) {
    await ddb.send(
      new UpdateCommand({
        TableName: tableName,
        Key: { account_id: accountId },
        UpdateExpression: 'SET cognito_sub = :sub',
        ConditionExpression: 'attribute_exists(account_id)',
        ExpressionAttributeValues: { ':sub': sub },
      }),
    );
    return { action: 'relinked', accountId, sub, loginCreated };
  }

  const id = newId();
  await ddb.send(
    new PutCommand({
      TableName: tableName,
      Item: { account_id: id, cognito_sub: sub },
      ConditionExpression: 'attribute_not_exists(account_id)',
    }),
  );
  return { action: 'created', accountId: id, sub, loginCreated };
}

/** Reads and validates the command line. Throws on a missing or malformed value. */
export function parseOptions(argv, env = process.env) {
  const { values } = parseArgs({
    args: argv,
    options: {
      'user-pool-id': { type: 'string' },
      email: { type: 'string' },
      'account-id': { type: 'string' },
      table: { type: 'string' },
    },
  });
  const userPoolId = values['user-pool-id'] ?? env.USER_POOL_ID;
  const email = values.email?.trim();
  const accountId = values['account-id']?.trim().toLowerCase();
  if (!userPoolId) {
    throw new Error('--user-pool-id (or USER_POOL_ID) is required');
  }
  if (!email || !EMAIL_RE.test(email)) {
    throw new Error('--email is required and must be an email address');
  }
  // An empty value must not fall through to creating a second account.
  if (accountId !== undefined && !UUID_RE.test(accountId)) {
    throw new Error('--account-id must be a UUID');
  }
  const tableName = values.table ?? env.ACCOUNT_TABLE ?? 'digitize-account';
  return { userPoolId, email, accountId, tableName };
}

async function main() {
  const options = parseOptions(process.argv.slice(2));
  const clients = {
    cognito: new CognitoIdentityProviderClient({}),
    ddb: DynamoDBDocumentClient.from(new DynamoDBClient({})),
  };
  const result = await createAccount(clients, options);
  console.log(
    result.loginCreated
      ? `Created the login ${options.email}. Cognito emails a temporary password.`
      : `Used the existing login ${options.email}.`,
  );
  console.log(`Account ${result.accountId}: ${result.action}.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Failed: ${error.message}`);
    process.exit(1);
  });
}
