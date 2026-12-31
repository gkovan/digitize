# Architecture

## System Overview

Serverless app in one CDK stack, `digitize-stack`. Every resource name starts with `digitize-`.

```mermaid
flowchart LR
  S[Staff browser] --> CF[CloudFront] --> WB[(S3 web bucket)]
  S --> CG[Cognito user pool]
  S -->|JWT| GW[API Gateway HTTP API]
  C[Customer] -->|GET /d/token| GW
  GW -->|/api| A[Lambda digitize-api]
  GW -->|/d| D[Lambda digitize-download]
  A --> DB[(4 DynamoDB tables)]
  D --> DB
  A --> SES[SES]
  D --> SES
  A -.presign, head.-> FB[(S3 files bucket)]
  D -.presign.-> FB
  S -->|pre-signed PUT| FB
  C -->|pre-signed GET| FB
```

Text fallback: staff load the app from CloudFront, sign in with Cognito and call the HTTP API with a token. Customers call only `/d/{token}`. Two Lambdas use DynamoDB, S3 and SES. Files move directly between browsers and S3 through pre-signed URLs.

## Authentication

- Cognito pool `digitize-staff`: email sign-in, self sign-up off, optional TOTP MFA (off with `-c localDev=true`), Cognito the only identity provider (`packages/infra/lib/auth.ts`).
- `accountRecovery: EMAIL_ONLY` (auth.ts:56) enables password recovery by email.
- Public app client, authorization code flow with PKCE; access and ID tokens 1 hour, refresh 1 day. The app keeps tokens in `sessionStorage` and does not renew silently.
- The HTTP API authorizer checks the pool and client on all `/api/*` routes. The app sends the access token, which carries `sub` but no email claim.
- Authorization: none beyond "signed in". See `api-documentation.md`.

## Data Model and Storage Keys

All tables have a string partition key, no sort key, on-demand billing, point-in-time recovery and `DESTROY` (`packages/infra/lib/data.ts`).

| Table (`digitize-`) | Key | GSI | Attributes |
|---|---|---|---|
| customer | `customer_id` | none | first_name, last_name, email, phone_number, mailing_address?, created_at |
| service-request | `service_request_id` | `customer_id-index` | customer_id, date, status |
| item | `item_id` | `service_request_id-index` | service_request_id, media_form_factor, downloaded_by_customer, s3_bucket?, s3_key?, time_downloaded_by_customer? |
| download-link | `token` | none | item_id, expires_at, ttl_epoch |

No record names an owner. Ownership can only follow the chain link -> item -> request -> customer.

S3 object key (`packages/backend/src/lib/ids.ts:51`): `<first>+<last>/<request date>/<item_id>--<file_name>`. The key has no owner part. It stays unique because `item_id` is a UUID, and the download path uses the stored `s3_key`, so existing objects do not depend on how new keys are built.

## Upload and Download Links

| Link | Lifetime | Who can use it | Notes |
|---|---|---|---|
| Upload (S3 PUT) | 15 min | Anyone holding the URL | No size or content-type limit |
| Download token `/d/{token}` | 7 days; row removed 30 days later | Anyone holding the link | 32 random bytes; never revoked; each send adds new ones |
| Download (S3 GET) | 15 min | Anyone holding the URL | Forces attachment name |

The files bucket blocks public access, requires TLS and allows browser `PUT` from the web origin only.

## Emails and Notices

| Email | From | To | Sent by | On failure |
|---|---|---|---|---|
| Download links | `SENDER_EMAIL` | customer.email | staff API | 502; status unchanged |
| First-download notice | `SENDER_EMAIL` | `NOTIFY_EMAIL` | download Lambda | logged, never retried |

The customer email is signed only "Thank you." with no business name or reply address (`api.ts`, `handleSendLinks`). The notice contains the customer's name and email. SES identities are created for the sender and, if different, the notify address. `docs/DIGITIZE-HLD-from-video.md` records an unresolved `AccessDeniedException` from SendEmail in the SES sandbox (not verified here).

## Infrastructure

- HTTP API: `$default` stage, throttle 20 rps / 50 burst shared by all routes, CORS limited to the CloudFront origin.
- Lambdas: Node.js 22, ARM64, 512 MB, 15 s, no VPC, no log retention set.
- IAM: table-wide grants per function, so data separation can rest only on application code. `ses:SendEmail` is pinned to the sender address.
- Both buckets use SSE-S3 and `autoDeleteObjects`. CloudFront uses OAC with SPA fallback to `index.html`.
- Outputs: WebUrl, ApiUrl, UserPoolId, FilesBucketName.

## Interaction Diagrams

### Staff call and upload

```mermaid
sequenceDiagram
  participant W as Web app
  participant G as API Gateway
  participant A as digitize-api
  participant DB as DynamoDB
  participant S3 as S3
  W->>G: POST upload-url (access token)
  G->>A: verified claims
  A->>DB: get item, request, customer
  A-->>W: pre-signed PUT URL and s3_key
  W->>S3: PUT file
  W->>G: POST upload-complete
  G->>A: verified claims
  A->>S3: HeadObject
  A->>DB: set s3_bucket, s3_key
```

Text fallback: the API loads item, request and customer, signs a PUT URL, the browser uploads, and the confirm call checks the object exists and saves its location. Customer and request screens use the same authorizer-to-table path.

### Send links and download

```mermaid
sequenceDiagram
  participant W as Web app
  participant A as digitize-api
  participant DB as DynamoDB
  participant M as SES
  participant C as Customer
  participant D as digitize-download
  W->>A: POST send-links
  A->>DB: get request, customer, items
  A->>DB: put one link per file
  A->>M: email customer
  A->>DB: set status
  C->>D: GET /d/token
  D->>DB: get link and item
  D->>DB: mark downloaded (first time only)
  D->>DB: get request and customer
  D->>M: notice to NOTIFY_EMAIL
  D->>DB: update request status
  D-->>C: 302 to pre-signed GET
```

Text fallback: send-links writes tokens, emails the customer and sets status. A download checks the token, marks the first download, loads the customer, sends the single-address notice, updates status and redirects. The item is marked before the notice, so a failed lookup or send loses that notice.

## Design Decisions and Implications for the Intent

- Links go through the app so downloads can be tracked (HLD D1). The route needs no sign-in and must stay that way.
- Fixed table names mean a key-schema change requires a replacement, which CloudFormation refuses for custom-named resources. Adding a GSI or an attribute does not replace a table.
- Changing user pool sign-in settings can replace the pool, which is `DESTROY`.
