import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { DigitizeStack } from '../lib/digitize-stack.js';
import { resolveEnvironment } from '../lib/environments.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_WEB = path.resolve(__dirname, 'fixtures/web');

let template: Template;

beforeAll(() => {
  const app = new App({ context: { frontendDist: FIXTURE_WEB } });
  const stack = new DigitizeStack(app, 'digitize-stack', {
    env: { account: '123456789012', region: 'us-east-1' },
    senderEmail: 'sender@example.com',
  });
  template = Template.fromStack(stack);
});

describe('storage (NFR1)', () => {
  it('files bucket blocks all public access and is encrypted', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: 'digitize-files-123456789012',
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: {
        ServerSideEncryptionConfiguration: [
          { ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } },
        ],
      },
    });
  });

  it('no bucket policy grants public access', () => {
    const policies = template.findResources('AWS::S3::BucketPolicy');
    for (const policy of Object.values(policies)) {
      const statements = policy.Properties.PolicyDocument.Statement as Array<Record<string, unknown>>;
      for (const statement of statements) {
        if (statement.Effect === 'Allow') {
          expect(statement.Principal).not.toBe('*');
          expect(statement.Principal).not.toEqual({ AWS: '*' });
        }
      }
    }
  });
});

describe('naming prefix (NFR4)', () => {
  it('every named DynamoDB table uses the digitize- prefix', () => {
    const tables = template.findResources('AWS::DynamoDB::Table');
    for (const table of Object.values(tables)) {
      expect(table.Properties.TableName).toMatch(/^digitize-/);
    }
    expect(Object.keys(tables)).toHaveLength(5);
  });

  it('buckets, user pool and functions use the prefix', () => {
    for (const bucket of Object.values(template.findResources('AWS::S3::Bucket'))) {
      expect(bucket.Properties.BucketName).toMatch(/^digitize-/);
    }
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'digitize-staff',
    });
    const fns = template.findResources('AWS::Lambda::Function');
    const named = Object.values(fns)
      .map((f) => f.Properties.FunctionName)
      .filter((n): n is string => typeof n === 'string');
    expect(named).toEqual(expect.arrayContaining(['digitize-api', 'digitize-download']));
    for (const name of named) {
      expect(name).toMatch(/^digitize-/);
    }
  });
});

describe('authorization (FR1.2)', () => {
  it('has a Cognito JWT authorizer', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
      AuthorizerType: 'JWT',
      Name: 'digitize-staff-jwt',
    });
  });

  it('the /d/{token} route has no authorizer; /api/* routes do', () => {
    const routes = template.findResources('AWS::ApiGatewayV2::Route');
    let sawDownload = false;
    let apiRouteCount = 0;
    for (const route of Object.values(routes)) {
      const key = route.Properties.RouteKey as string;
      if (key === 'GET /d/{token}') {
        sawDownload = true;
        expect(route.Properties.AuthorizationType ?? 'NONE').toBe('NONE');
      } else if (key?.includes('/api/')) {
        apiRouteCount++;
        expect(route.Properties.AuthorizationType).toBe('JWT');
      }
    }
    expect(sawDownload).toBe(true);
    expect(apiRouteCount).toBe(9);
  });
});

describe('provider ownership (FR2.2, FR3.1)', () => {
  it('the customer table is indexed by owner, sorted by creation time', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'digitize-customer',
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
    });
  });

  it('accounts are indexed by login, and both functions can only read them', () => {
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'digitize-account',
      KeySchema: [{ AttributeName: 'account_id', KeyType: 'HASH' }],
      GlobalSecondaryIndexes: [
        {
          IndexName: 'cognito_sub-index',
          KeySchema: [{ AttributeName: 'cognito_sub', KeyType: 'HASH' }],
          Projection: { ProjectionType: 'ALL' },
        },
      ],
    });
    const [tableId] = Object.keys(
      template.findResources('AWS::DynamoDB::Table', {
        Properties: { TableName: 'digitize-account' },
      }),
    );
    const grants = Object.values(template.findResources('AWS::IAM::Policy')).flatMap((policy) =>
      (policy.Properties.PolicyDocument.Statement as Array<{ Action: string | string[]; Resource: unknown }>)
        .filter((s) => JSON.stringify(s.Resource).includes(`"${tableId}"`))
        .map((s) => ({ actions: [s.Action].flat(), roles: JSON.stringify(policy.Properties.Roles) })),
    );

    const roles = [...new Set(grants.map((g) => g.roles))];
    expect(roles).toHaveLength(2);
    expect(roles.join()).toContain('ApiFunction');
    expect(roles.join()).toContain('DownloadFunction');
    for (const action of grants.flatMap((g) => g.actions)) {
      expect(action).toMatch(
        /^dynamodb:(BatchGetItem|ConditionCheckItem|DescribeTable|GetItem|GetRecords|GetShardIterator|Query|Scan)$/,
      );
    }
  });

  it('only the download function may look up users, and only in this pool', () => {
    const policies = template.findResources('AWS::IAM::Policy');
    const grants = Object.values(policies).flatMap((policy) =>
      (policy.Properties.PolicyDocument.Statement as Array<Record<string, unknown>>)
        .filter((s) => JSON.stringify(s.Action).includes('cognito-idp:'))
        .map((s) => ({ statement: s, roles: JSON.stringify(policy.Properties.Roles) })),
    );
    const [poolId] = Object.keys(template.findResources('AWS::Cognito::UserPool'));

    expect(grants).toHaveLength(1);
    expect(grants[0]!.statement).toEqual({
      Effect: 'Allow',
      Action: 'cognito-idp:AdminGetUser',
      Resource: { 'Fn::GetAtt': [poolId, 'Arn'] },
    });
    expect(grants[0]!.roles).toContain('DownloadFunction');
  });
});

describe('environments', () => {
  it('maps dev and prod to their account and region', () => {
    expect(resolveEnvironment('prod', {})).toEqual({
      account: '185760548857',
      region: 'us-east-1',
      nameSuffix: '',
    });
    expect(resolveEnvironment('dev', {})).toEqual({
      account: '185760548857',
      region: 'us-west-1',
      nameSuffix: '-dev',
    });
  });

  it('refuses an unknown name, and no name in the real account', () => {
    expect(() => resolveEnvironment('staging', {})).toThrow(/Unknown env/);
    expect(() => resolveEnvironment(undefined, { account: '185760548857' })).toThrow(/Choose/);
    expect(resolveEnvironment(undefined, { account: '000000000000' }).nameSuffix).toBe('');
  });

  it('gives DEV its own bucket names', () => {
    const app = new App({ context: { frontendDist: FIXTURE_WEB } });
    const dev = Template.fromStack(
      new DigitizeStack(app, 'digitize-stack', {
        env: { account: '185760548857', region: 'us-west-1' },
        senderEmail: 'sender@example.com',
        nameSuffix: '-dev',
      }),
    );
    for (const name of ['digitize-files-185760548857-dev', 'digitize-web-185760548857-dev']) {
      dev.hasResourceProperties('AWS::S3::Bucket', { BucketName: name });
    }
    dev.hasResourceProperties('AWS::CloudFront::OriginAccessControl', {
      OriginAccessControlConfig: Match.objectLike({ Name: 'digitize-web-dev' }),
    });
  });
});

describe('data settings', () => {
  it('password reset by email stays on (FR1.2)', () => {
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      AccountRecoverySetting: {
        RecoveryMechanisms: [{ Name: 'verified_email', Priority: 1 }],
      },
    });
  });

  it('tables have point-in-time recovery on', () => {
    const tables = template.findResources('AWS::DynamoDB::Table');
    for (const table of Object.values(tables)) {
      expect(table.Properties.PointInTimeRecoverySpecification).toEqual({
        PointInTimeRecoveryEnabled: true,
      });
    }
  });
});
