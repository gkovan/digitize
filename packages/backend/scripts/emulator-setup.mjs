/**
 * Creates the DynamoDB tables and S3 bucket that the backend expects, against
 * whatever AWS endpoint the environment points at. Intended for the local AWS
 * Emulator: source ~/.aws/emulator/9297.env first so the clients target it.
 *
 * Safe to run repeatedly: existing resources are left as they are. The table
 * key schemas and GSIs mirror packages/infra/lib/data.ts, and the bucket name
 * mirrors packages/infra/lib/storage.ts (account 000000000000 on the emulator).
 *
 * Run from the repo root (or anywhere) with the emulator env loaded:
 *   ( . ~/.aws/emulator/9297.env && node packages/backend/scripts/emulator-setup.mjs )
 */

import {
  CreateTableCommand,
  DescribeTableCommand,
  DynamoDBClient,
  ResourceInUseException,
} from '@aws-sdk/client-dynamodb';
import {
  BucketAlreadyOwnedByYou,
  CreateBucketCommand,
  HeadBucketCommand,
  S3Client,
} from '@aws-sdk/client-s3';

// Physical names must match the backend's env vars (see the printed exports below)
// and the CDK resources. The bucket uses the emulator's fixed account id.
const ACCOUNT = '000000000000';
const FILES_BUCKET = `digitize-files-${ACCOUNT}`;

const TABLES = [
  {
    TableName: 'digitize-customer',
    KeySchema: [{ AttributeName: 'customer_id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'customer_id', AttributeType: 'S' },
      { AttributeName: 'owner_id', AttributeType: 'S' },
      { AttributeName: 'created_at', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'owner_id-index',
        KeySchema: [
          { AttributeName: 'owner_id', KeyType: 'HASH' },
          { AttributeName: 'created_at', KeyType: 'RANGE' },
        ],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: 'digitize-service-request',
    KeySchema: [{ AttributeName: 'service_request_id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'service_request_id', AttributeType: 'S' },
      { AttributeName: 'customer_id', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'customer_id-index',
        KeySchema: [{ AttributeName: 'customer_id', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: 'digitize-item',
    KeySchema: [{ AttributeName: 'item_id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'item_id', AttributeType: 'S' },
      { AttributeName: 'service_request_id', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'service_request_id-index',
        KeySchema: [{ AttributeName: 'service_request_id', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
  {
    TableName: 'digitize-download-link',
    KeySchema: [{ AttributeName: 'token', KeyType: 'HASH' }],
    AttributeDefinitions: [{ AttributeName: 'token', AttributeType: 'S' }],
  },
  {
    TableName: 'digitize-account',
    KeySchema: [{ AttributeName: 'account_id', KeyType: 'HASH' }],
    AttributeDefinitions: [
      { AttributeName: 'account_id', AttributeType: 'S' },
      { AttributeName: 'cognito_sub', AttributeType: 'S' },
    ],
    GlobalSecondaryIndexes: [
      {
        IndexName: 'cognito_sub-index',
        KeySchema: [{ AttributeName: 'cognito_sub', KeyType: 'HASH' }],
        Projection: { ProjectionType: 'ALL' },
      },
    ],
  },
];

function assertEmulator() {
  if (!process.env.AWS_ENDPOINT_URL) {
    throw new Error(
      'AWS_ENDPOINT_URL is not set. Load the emulator env first:\n' +
        '  ( . ~/.aws/emulator/9297.env && node packages/backend/scripts/emulator-setup.mjs )',
    );
  }
}

async function waitActive(ddb, tableName) {
  const deadline = Date.now() + 30_000;
  for (;;) {
    const out = await ddb.send(new DescribeTableCommand({ TableName: tableName }));
    if (out.Table?.TableStatus === 'ACTIVE') return;
    if (Date.now() > deadline) {
      throw new Error(`Table ${tableName} not ACTIVE after 30s`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

async function ensureTable(ddb, spec) {
  try {
    await ddb.send(
      new CreateTableCommand({ ...spec, BillingMode: 'PAY_PER_REQUEST' }),
    );
    // On AWS a table may start as CREATING; wait until it is ACTIVE before use.
    await waitActive(ddb, spec.TableName);
    console.log(`  created table ${spec.TableName}`);
  } catch (error) {
    if (error instanceof ResourceInUseException) {
      console.log(`  table ${spec.TableName} already exists`);
      return;
    }
    throw error;
  }
}

async function ensureBucket(s3, name) {
  try {
    await s3.send(new HeadBucketCommand({ Bucket: name }));
    console.log(`  bucket ${name} already exists`);
    return;
  } catch {
    // Not found (or no access): fall through to create.
  }
  try {
    await s3.send(new CreateBucketCommand({ Bucket: name }));
    console.log(`  created bucket ${name}`);
  } catch (error) {
    if (error instanceof BucketAlreadyOwnedByYou) {
      console.log(`  bucket ${name} already exists`);
      return;
    }
    throw error;
  }
}

async function main() {
  assertEmulator();
  console.log(`Using endpoint ${process.env.AWS_ENDPOINT_URL}`);

  const ddb = new DynamoDBClient({});
  const s3 = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });

  console.log('DynamoDB tables:');
  for (const spec of TABLES) {
    await ensureTable(ddb, spec);
  }

  console.log('S3 buckets:');
  await ensureBucket(s3, FILES_BUCKET);

  console.log('\nDone. Export these so the backend uses the emulator resources:');
  console.log('  export CUSTOMER_TABLE=digitize-customer');
  console.log('  export REQUEST_TABLE=digitize-service-request');
  console.log('  export ITEM_TABLE=digitize-item');
  console.log('  export LINK_TABLE=digitize-download-link');
  console.log('  export ACCOUNT_TABLE=digitize-account');
  console.log(`  export FILES_BUCKET=${FILES_BUCKET}`);
}

main().catch((error) => {
  console.error('Setup failed:', error);
  process.exit(1);
});
