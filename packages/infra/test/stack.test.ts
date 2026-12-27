import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { DigitizeStack } from '../lib/digitize-stack.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE_WEB = path.resolve(__dirname, 'fixtures/web');

let template: Template;

beforeAll(() => {
  const app = new App({ context: { frontendDist: FIXTURE_WEB } });
  const stack = new DigitizeStack(app, 'digitize-stack', {
    env: { account: '123456789012', region: 'us-east-1' },
    senderEmail: 'sender@example.com',
    notifyEmail: 'owner@example.com',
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
    expect(Object.keys(tables)).toHaveLength(4);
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

describe('data settings', () => {
  it('tables have point-in-time recovery on', () => {
    const tables = template.findResources('AWS::DynamoDB::Table');
    for (const table of Object.values(tables)) {
      expect(table.Properties.PointInTimeRecoverySpecification).toEqual({
        PointInTimeRecoveryEnabled: true,
      });
    }
  });
});
