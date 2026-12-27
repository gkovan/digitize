<!-- Transcribed from video of digitize-infrastructure.md preview, 2026-12-26. Passages marked [cut off in video] ran past the right edge of the camera frame and could not be read. ASCII diagram spacing is approximate. -->

# Digitize Infrastructure

The AWS infrastructure defined in `packages/infra`, written from the CDK source (`bin/digitize.ts`, `lib/*.ts`). For runtime behavior, see [digitize-backend-api.md](digitize-backend-api.md) and [digitize-frontend.md](digitize-frontend.md) [cut off in video]

## 1. Overview

Everything is in one CloudFormation stack, `digitize-stack`, defined with AWS CDK v2 in TypeScript. Every resource in it is tagged `app=digitize`. The stack is a proof of concept [cut off in video] resource uses `RemovalPolicy.DESTROY` (see §9).

```
                     Staff browser                              Customer browser
                          |                                            |
        +-----------------+-----------------+                          | email link
        | HTTPS           | OIDC code + PKCE| PUT (pre-signed)         | GET /d/{token}
        v                 v                 v                          v
+----------------+ +--------------+ +----------------+ +------------------------------+
| CloudFront     | | Cognito      | | S3             | | API Gateway HTTP API         |
| digitize-web   | | digitize-staff| | digitize-files-| | digitize-api ($default)      |
| (OAC, HTTPS    | | hosted UI    | | <account>      | | /api/*  — JWT auth           |
|  only)         | +--------------+ +----------------+ | /d/{token} (public)          |
+----------------+        | JWT verify       ^          +------------------------------+
        | SigV4           +------------------+                |              |
        v                                                     v              v
+----------------+                                  +--------------+ +--------------+
| S3 digitize-web|                                  | Lambda       | | Lambda       |
| -<account>     |                                  | digitize-api | | digitize-    |
| (SPA +         |                                  +--------------+ | download     |
|  config.json)  |                                         |         +--------------+
+----------------+                            presign / head |               |
                                                     +--------------+ +--------------+
                                                     | DynamoDB x4  | | Amazon SES   |
                                                     | digitize-*   | | (sender +    |
                                                     +--------------+ |  notify ids) |
                                                                      +--------------+
```

Source layout:

| File | Construct | Contents |
|---|---|---|
| `bin/digitize.ts` | CDK app | Reads context, checks that the frontend is built, creates the stack |
| `lib/digitize-stack.ts` | `DigitizeStack` | Connects the constructs, validates the email inputs, defines outputs |
| `lib/data.ts` | `DigitizeData` | 4 DynamoDB tables |
| `lib/storage.ts` | `DigitizeStorage` | Files bucket, web bucket, browser-upload CORS |
| `lib/web.ts` | `DigitizeWebDistribution`, `DigitizeWebDeployment` | CloudFront distribution, SPA upload and `config.json` |
| `lib/auth.ts` | `DigitizeAuth` | Cognito user pool, hosted domain, web client |
| `lib/ses.ts` | `DigitizeEmail` | SES email identities, the shared `ses:SendEmail` policy statement |
| `lib/api.ts` | `DigitizeApi` | HTTP API, routes, JWT authorizer, 2 Lambda functions |

Construction order and dependencies in `DigitizeStack`:

```
Data ────────────────────────────────────────────────────────> Api
Storage ──> Web (distribution) ──> web.url ──┬──> Storage.allowBrowserUploadsFrom(web.url)
                                             ├──> Auth (callback/logout URLs)
                                             └──> Api (CORS origin)
Email ──> sendEmailStatement ─────────────────────────────────> Api
Auth + Api ──> WebDeployment (writes config.json)
```

## 2. Data: DynamoDB (`lib/data.ts`)

Every table uses the same settings:

- on-demand billing (`PAY_PER_REQUEST`)
- AWS-managed encryption at rest
- point-in-time recovery on
- string partition key
- `RemovalPolicy.DESTROY`

| Table | Partition key | GSI (projection ALL) | TTL attribute |
|---|---|---|---|
| `digitize-customer` | `customer_id` | none | none |
| `digitize-service-request` | `service_request_id` | `customer_id-index` (PK `customer_id`) | none |
| `digitize-item` | `item_id` | `service_request_id-index` (PK `service_request_id`) | none |
| `digitize-download-link` | `token` | none | `ttl_epoch` |

None of the tables or GSIs has a sort key.

## 3. Storage: S3 (`lib/storage.ts`)

Both buckets share these settings:

- `BlockPublicAccess.BLOCK_ALL`
- SSE-S3 encryption
- a bucket policy that denies any request not made over TLS (`enforceSSL`)
- ACLs disabled (`BUCKET_OWNER_ENFORCED`)
- `RemovalPolicy.DESTROY` with `autoDeleteObjects: true`. CDK adds a custom-resource Lambda that empties the bucket when the stack is deleted.

| Bucket | Purpose | Extra configuration |
|---|---|---|
| `digitize-files-<account>` | Customers' digitized files | Lifecycle rule: abort incomplete multipart uploads after 7 days. CORS: `PUT` only, from the CloudFront web URL only, exposes `ETag`, max age 3000 s |
| `digitize-web-<account>` | Built staff SPA and `config.json` | Read only by CloudFront through Origin Access Control |

Files are never served from the bucket directly. Uploads use pre-signed `PUT` URLs from `digitize-api`. Downloads use pre-signed `GET` URLs, valid for 15 minutes, from `digitize-download` [cut off in video]

Versioning and server access logging are not enabled.

## 4. Web hosting: CloudFront (`lib/web.ts`)

`DigitizeWebDistribution`

| Setting | Value |
|---|---|
| Comment | `digitize-web` |
| Origin | Web bucket through OAC `digitize-web-oac` (SigV4 always) |
| Viewer protocol | Redirect HTTP to HTTPS |
| HTTP versions | HTTP/2 and HTTP/3 |
| Price class | `PRICE_CLASS_100` (North America and Europe edges) |
| Cache policy | `CachingOptimized` (managed) |
| Response headers | `SecurityHeadersPolicy` (managed): HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, X-XSS-Protection |
| Default root object | `index.html` |
| SPA fallback | Origin 403 and 404 return `/index.html` with status 200 and a 0 s error-cache TTL, so client-side routes load |
| Domain | Default `https://<id>.cloudfront.net` (no custom domain or certificate) |

`DigitizeWebDeployment` uses an `s3deploy.BucketDeployment` (custom-resource Lambda with 256 MB of memory). It:

1. Uploads `packages/frontend/dist` to the web bucket.
2. Writes `config.json`, which it builds from deploy-time tokens:

```json
{
  "region": "<AWS::Region>",
  "userPoolId": "<user pool id>",
  "clientId": "<digitize-web client id>",
  "cognitoDomain": "https://digitize-<account>.auth.<region>.amazoncognito.com",
  "apiUrl": "https://<api-id>.execute-api.<region>.amazonaws.com"
}
```

3. Invalidates `/*` on the distribution.

`config.json` holds only public identifiers and no secrets. Because the distribution uses `CachingOptimized`, the invalidation is what makes a new deployment visible straight away. The frontend also fetches `config.json` with `cache: no-store`.

## 5. Authentication: Cognito (`lib/auth.ts`)

User pool `digitize-staff`

| Setting | Value |
|---|---|
| Self sign-up | Disabled. An administrator creates staff accounts. |
| Sign-in alias | Email (required, mutable, auto-verified) |
| Password policy | At least 12 characters, with lowercase, uppercase and a digit. Symbols not required. Temporary password valid 3 days. |
| MFA | Optional, TOTP only (SMS off). |
| Account recovery | Email only |
| Removal | `DESTROY`. Deleting the stack deletes every staff account. |

Hosted domain: `digitize-<account>` (Cognito-prefixed domain).

App client `digitize-web`

| Setting | Value |
|---|---|
| Client secret | None (public SPA client) |
| OAuth flow | Authorization code grant (PKCE enforced by the SPA library) |
| Scopes | `openid`, `email`, `profile` |
| Callback / logout URL | `<CloudFront URL>/` |
| Identity providers | Cognito only |
| `preventUserExistenceErrors` | On |
| Token validity | Access 1 h, ID 1 h, refresh 1 day |

The frontend doesn't use the refresh token: silent renew is off and tokens are kept in sessionStorage.

## 6. Email: SES (`lib/ses.ts`)

- An SES email identity for `senderEmail`, plus one for `notifyEmail` if it's a different address (compared case-insensitively). After deployment, AWS emails each address a verification link; sending fails until the sender is verified.
- `sendEmailStatement` is one IAM statement, attached to both Lambda roles:
  - Action `ses:SendEmail`
  - Resource `arn:<partition>:ses:<region>:<account>:identity/*`
  - Condition `StringEquals ses:FromAddress = <senderEmail>`

The wildcard resource is deliberate. In the SES sandbox, SES also checks permission against the recipient identity. The condition limits the From address to the configured sender.

> **SES sandbox:** a new account is in the SES sandbox, so it can send only to verified addresses. Until production access is granted, every customer address must also be verified, or `send-links` returns 502. The stack doesn't request production access.

## 7. API and compute (`lib/api.ts`)

### 7.1 HTTP API `digitize-api`

| Setting | Value |
|---|---|
| Type | API Gateway v2 HTTP API, Lambda proxy integrations (payload 2.0) |
| Stage | `$default`, auto-deploy. The automatic default stage is turned off and this one is created explicitly. |
| Throttling | 20 req/s rate, burst 50. This is a stage-level default, so it applies to every route, including `/d/{token}`. |
| CORS | Origin: the CloudFront URL only. Methods: `GET`, `POST`, `OPTIONS`. Headers: `authorization`, `content-type`. Max age 1 h. |
| Endpoint | Default `https://<api-id>.execute-api.<region>.amazonaws.com`. No custom domain. |

Routes

| Method | Path | Integration | Authorizer |
|---|---|---|---|
| GET | `/api/customers` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/customers` | `digitize-api` | `digitize-staff-jwt` |
| GET | `/api/customers/{customerId}` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/customers/{customerId}/requests` | `digitize-api` | `digitize-staff-jwt` |
| GET | `/api/requests/{requestId}` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/requests/{requestId}/items` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/items/{itemId}/upload-url` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/items/{itemId}/upload-complete` | `digitize-api` | `digitize-staff-jwt` |
| POST | `/api/requests/{requestId}/send-links` | `digitize-api` | `digitize-staff-jwt` |
| GET | `/d/{token}` | `digitize-download` | none (the link token is checked in code) |

`digitize-staff-jwt` is an `HttpUserPoolAuthorizer`: issuer = the `digitize-staff` pool, audience = the `digitize-web` client.

### 7.2 Lambda functions

Both are built with `NodejsFunction` (esbuild) from `packages/backend/src/handlers/` and share these settings:

| Setting | Value |
|---|---|
| Runtime | Node.js 22.x |
| Architecture | ARM64 (Graviton) |
| Memory / timeout | 512 MB / 15 s |
| Bundle | Minified CJS with source maps, target `node22`. AWS SDK v3 is bundled too (`externalModules: []`), so the deployed code uses the tested version. |
| `NODE_OPTIONS` | `--enable-source-maps` |
| Dependency lock | Root `package-lock.json` (npm workspaces) |

| Function | Entry | Environment variables |
|---|---|---|
| `digitize-api` | `api.ts` | `CUSTOMER_TABLE`, `REQUEST_TABLE`, `ITEM_TABLE`, `LINK_TABLE`, `FILES_BUCKET`, `SENDER_EMAIL`, `LINK_BASE_URL` (= API endpoint) |
| `digitize-download` | `download.ts` | `CUSTOMER_TABLE`, `REQUEST_TABLE`, `ITEM_TABLE`, `LINK_TABLE`, `FILES_BUCKET`, `SENDER_EMAIL`, `NOTIFY_EMAIL` |

Neither function runs in a VPC or has reserved concurrency. No log retention is set, so the CloudWatch log groups keep logs forever.

### 7.3 IAM permissions

Each function gets its own execution role from CDK grants, plus the basic Lambda logging policy.

| Resource | `digitize-api` | `digitize-download` |
|---|---|---|
| `digitize-customer` | read/write | read |
| `digitize-service-request` (+ GSI) | read/write | read/write |
| `digitize-item` (+ GSI) | read/write | read/write |
| `digitize-download-link` | write only | read only |
| Files bucket | `grantPut` (presigned upload) + `grantRead` (HeadObject) | `grantRead` (presigned download) |
| SES | `ses:SendEmail`, From = sender | `ses:SendEmail`, From = sender |

The split on the link table means the staff API can create tokens but can't read them, and the public route can check tokens but can't create them.

## 8. Configuration, outputs and deployment

### 8.1 Inputs

| Input | Source | Check |
|---|---|---|
| `senderEmail` | CDK context `-c senderEmail=...` | Required, must match an email pattern |
| `notifyEmail` | CDK context `-c notifyEmail=...` | Required, must match an email pattern |
| Account / region | `CDK_DEFAULT_ACCOUNT` / `CDK_DEFAULT_REGION` (the active AWS profile) | Required |
| Web app | `packages/frontend/dist` | Must exist at synth time, or synth fails with instructions |

`cdk.json` sets both email context values to `""`, so they must be passed on the command line. It also turns on these CDK feature flags: `checkSecretUsage`, `iam:minimizePolicies`, `s3:defaultLoggingPolicy`, `TLS 1.2 (2021)` CloudFront security policy, `apigateway:disableCloudWatchRole` and `enablePartitionLiterals`.

### 8.2 Stack outputs

| Output | Value |
|---|---|
| `WebUrl` | `https://<id>.cloudfront.net` (staff app) |
| `ApiUrl` | HTTP API endpoint (download links are `<ApiUrl>/d/{token}`) |
| `UserPoolId` | Where staff users are created |
| `FilesBucketName` | `digitize-files-<account>` |

### 8.3 Commands

From the repository root (npm workspaces, Node ≥ 22.12):

```bash
export SENDER_EMAIL=sender@example.com
export NOTIFY_EMAIL=owner@example.com
npm run build    # frontend Vite build + backend typecheck + infra typecheck + cdk synth
npm run deploy   # build, then: cdk deploy digitize-stack -c senderEmail=... -c notifyEmail=...
```

The account must be CDK-bootstrapped (`cdk bootstrap`) first. Inside `packages/infra`:

| Script | Command |
|---|---|
| `test` | `vitest run` (stack assertion tests) |
| `typecheck` | `tsc --noEmit` |
| `synth` | `cdk synth --quiet` (needs `-c` values: `npm run synth -- -c senderEmail=... -c notifyEmail=...`) |
| `build` | typecheck + synth, with `-c` taken from `$SENDER_EMAIL` / `$NOTIFY_EMAIL` |
| `deploy` | `cdk deploy digitize-stack`. This does not pass `-c` by itself. Use the root `npm run deploy`, or add `-c ...`. |

### 8.4 Steps after deployment

1. Click the SES verification emails sent to `senderEmail` (and `notifyEmail`).
2. While the account is in the SES sandbox, verify the customer addresses too, or request production access.
3. Create staff users in the `UserPoolId` pool, for example with `aws cognito-idp admin-create-user`. They get a temporary password and must set a new one at first sign-in.
4. Open `WebUrl`.

### 8.5 Tests (`test/stack.test.ts`)

The tests synthesize the stack against `test/fixtures/web` and check that:

- The files bucket blocks all public access and is encrypted, and no bucket policy has a public grant (NFR1).
- Every named resource uses the `digitize-` prefix (NFR4).
- The Cognito JWT authorizer is on every `/api/*` route and not on `/d/{token}` (FR1.2).

## 9. Security and operations notes

How the security requirements map to the code:

| Concern | Implementation |
|---|---|
| Private storage (NFR1) | Both buckets block all public access and require TLS. Files are reachable only through short-lived pre-signed URLs. The web bucket is readable only through CloudFront OAC. |
| Encryption | SSE-S3 on buckets, AWS-managed keys on DynamoDB, TLS everywhere |
| HTTPS (NFR3) | CloudFront redirects to HTTPS. API Gateway and Cognito serve HTTPS only. |
| Staff auth (FR1) | Cognito with no self sign-up, JWT authorizer on all `/api/*` routes, and the handler checks the claims again. |
| No credentials in code (NFR6) | Lambdas use their IAM roles. `config.json` holds only public IDs. |
| Least privilege | Separate role per function, split read/write on the link table, SES limited to one From address |

Things a production deployment would still need to address:

- **Data loss on stack delete.** All four tables, both buckets (emptied automatically) and the user pool are destroyed. Point-in-time recovery backups go with the tables.
- **No observability resources.** There are no CloudWatch alarms or dashboards, no API Gateway access logs, no CloudFront or S3 access logs, and the Lambda log groups never expire.
- **No WAF** on CloudFront or the API. The only abuse protection is stage throttling (20 rps / 50 burst), which the public `/d/{token}` route shares with the staff API.
- **Default domains.** There are no custom domains, so customer emails show a raw `execute-api` URL.
- **SES sandbox.** It limits sending to verified addresses until production access is requested.
- **No files-bucket versioning.** Replacing a file with the same name overwrites the old one permanently.
