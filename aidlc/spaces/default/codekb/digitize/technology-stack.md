# Technology Stack

## Languages and runtime

| Technology | Version |
|---|---|
| TypeScript | 5.9.3 |
| Node.js | >= 22.12 to build; Lambda Node.js 22 |

## Frameworks and libraries

Versions are those locked in `package-lock.json`.

| Area | Technology | Version |
|---|---|---|
| UI | React, React DOM | 19.3.1 |
| Routing | React Router | 7.18.8 |
| Auth client | oidc-client-ts / react-oidc-context | 3.5.0 / 3.3.1 |
| Styling | Tailwind CSS, shadcn/ui on Radix | 4.3.5 |
| Build | Vite | 6.4.6 |
| AWS SDK | JavaScript v3 (DynamoDB, S3, SES v2, presigner) | 3.1197.0 |
| IaC | aws-cdk-lib / CDK CLI / constructs | 2.279.0 / 2.1152.0 / 10.8.1 |
| Tests | Vitest | 2.1.9 |

## AWS services

API Gateway HTTP API, Lambda (ARM64), DynamoDB, S3, CloudFront, Cognito, SES, IAM, CloudWatch Logs.

## Local development

`packages/backend/scripts/emulator-setup.mjs` creates the tables and files bucket on a local AWS emulator. `-c localDev=true` turns MFA off and skips CloudFront invalidation.
