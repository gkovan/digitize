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
  A --> DB[(5 DynamoDB tables)]
  D --> DB
  A --> SES[SES]
  D --> SES
  D -->|AdminGetUser| CG
  A -.presign, head.-> FB[(S3 files bucket)]
  D -.presign.-> FB
  S -->|pre-signed PUT| FB
  C -->|pre-signed GET| FB
```

Text fallback: staff load the app from CloudFront, sign in with Cognito and call the HTTP API with a token. Customers call only `/d/{token}`. Two Lambdas use DynamoDB, S3 and SES, and the download Lambda also looks up the provider's email in Cognito. Files move directly between browsers and S3 through pre-signed URLs.

## Authentication

- Cognito pool `digitize-staff`: email sign-in, self sign-up off, optional TOTP MFA (off with `-c localDev=true`), Cognito the only identity provider (`packages/infra/lib/auth.ts`).
- `accountRecovery: EMAIL_ONLY` enables password recovery by email.
- Hosted domain `digitize-<account>`. Public app client, authorization code flow with PKCE; scopes openid, email, profile; access and ID tokens 1 hour, refresh 1 day.
- The only callback URL and the only logout URL are `<CloudFront URL>/` (`digitize-stack.ts`). No localhost URL is registered, so sign-in does not work from a local Vite server against a deployed pool.
- The HTTP API authorizer checks the pool and client on all `/api/*` routes. The app sends the access token, which carries `sub` but no email claim.
- Authorization: the API resolves `sub` to a provider account and checks customer ownership (backend, skimmed). See `api-documentation.md`.

## Web App Routing and Session

- `src/App.tsx`: `/`, `/customers/:customerId` and `/requests/:requestId`, each wrapped in `RequireAuth` then `Layout`. `*` redirects to `/`. `/` is the customer list. There is no public route and no `/customers` list route.
- `src/main.tsx`: loads `/config.json` first, then configures `oidc-client-ts`: `redirect_uri` and `post_logout_redirect_uri` are `<origin>/`, `automaticSilentRenew: false`, user and state stores in `sessionStorage`. `onSigninCallback` removes the query and keeps the path.
- `components/RequireAuth.tsx`: calls `signinRedirect()` whenever it is not loading, not authenticated, has no error and no navigation is active. On `auth.error` it shows "Sign-in failed" with a retry button.
- Sign-out (`components/Layout.tsx`): `removeUser()`, then navigate to Cognito `/logout` with `logout_uri=<origin>/`. The guard can call `signinRedirect()` between these steps and compete with the logout navigation (inferred from the code, not run).
- Token expiry: no code subscribes to expiry events or reads `expires_at`, and nothing handles a 401 centrally. `useApi` sends whatever access token it holds. A rejected call becomes an `ApiError` that the page shows inline.
- Deep links are not restored after sign-in because no return path is saved.

Unverified library and service behaviour (from general knowledge): `isAuthenticated` is probably not re-evaluated by a timer; Cognito's hosted session cookie (about 1 hour) is separate from the tokens and may sign the user back in without a password.

## Data Model and Storage Keys

All tables have a string partition key, on-demand billing, point-in-time recovery and `DESTROY` (`packages/infra/lib/data.ts`). The base tables have no sort key.

| Table (`digitize-`) | Key | GSI | Attributes |
|---|---|---|---|
| customer | `customer_id` | `owner_id-index` (sort `created_at`, sparse) | owner_id, first_name, last_name, email, phone_number, mailing_address?, created_at |
| service-request | `service_request_id` | `customer_id-index` | customer_id, date, status |
| item | `item_id` | `service_request_id-index` | service_request_id, media_form_factor, downloaded_by_customer, s3_bucket?, s3_key?, time_downloaded_by_customer? |
| download-link | `token` | none | item_id, expires_at, ttl_epoch |
| account | `account_id` | `cognito_sub-index` | cognito_sub (other fields not analyzed) |

Ownership is stored on the customer only. Requests and items are followed up the chain to it, and a download link follows link -> item -> request -> customer. The account table is written only by `backend/scripts/create-account.mjs`.

S3 object key (`packages/backend/src/lib/ids.ts`, from the earlier scan): `<first>+<last>/<request date>/<item_id>--<file_name>`. It has no owner part and stays unique because `item_id` is a UUID.

## Upload and Download Links

| Link | Lifetime | Who can use it | Notes |
|---|---|---|---|
| Upload (S3 PUT) | 15 min | Anyone holding the URL | No size or content-type limit |
| Download token `/d/{token}` | 7 days; row removed 30 days later | Anyone holding the link | 32 random bytes; never revoked; each send adds new ones |
| Download (S3 GET) | 15 min | Anyone holding the URL | Forces attachment name |

The files bucket blocks public access, requires TLS and allows browser `PUT` from the web origin only. Lifetimes set in backend code come from the earlier scan.

## Emails and Notices

| Email | From | To | Sent by | On failure |
|---|---|---|---|---|
| Download links | `SENDER_EMAIL` | customer.email | staff API | 502; status unchanged |
| First-download notice | `SENDER_EMAIL` | owning provider's sign-in email | download Lambda | earlier scan: logged, never retried |

The stack creates one SES identity, for the sender. `docs/DIGITIZE-HLD-from-video.md` records an unresolved `AccessDeniedException` from SendEmail in the SES sandbox (not verified here).

## Infrastructure

- Environments (`lib/environments.ts`, `-c env=dev|prod`): one account, prod in `us-east-1`, dev in `us-west-1` with a `-dev` suffix on bucket and origin access control names.
- HTTP API: `$default` stage, throttle 20 rps / 50 burst shared by all routes, CORS limited to the CloudFront origin.
- Lambdas: Node.js 22, ARM64, 512 MB, 15 s, no VPC, no log retention set.
- IAM: table-wide grants per function, so data separation rests on application code. Both functions can only read the account table. `ses:SendEmail` is limited by a `ses:FromAddress` condition on `identity/*`. Only the download function has `cognito-idp:AdminGetUser`.
- Web delivery (`lib/web.ts`): private S3 origin with OAC, `defaultRootObject: index.html`, 403 and 404 return `/index.html` with 200, `CACHING_OPTIMIZED`, managed `SECURITY_HEADERS` policy. The stack defines no Content-Security-Policy.
- The deployment uploads `frontend/dist` and writes `config.json` (`region`, `userPoolId`, `clientId`, `cognitoDomain`, `apiUrl`).
- Both buckets use SSE-S3 and `autoDeleteObjects`.
- Outputs: WebUrl, ApiUrl, UserPoolId, AccountTableName, FilesBucketName.

## Interaction Diagrams

### Page load, sign-in and token expiry

```mermaid
sequenceDiagram
  participant B as Web app
  participant CF as CloudFront
  participant CG as Cognito
  participant G as API Gateway
  B->>CF: GET page and config.json
  B->>CG: signinRedirect when signed out
  CG-->>B: redirect to / with code and state
  B->>CG: exchange code with PKCE
  CG-->>B: tokens kept in sessionStorage
  B->>G: GET /api/customers with access token
  Note over B: token expires after 1 hour, app does not react
  B->>G: next call with expired token
  G-->>B: 401
  Note over B: page shows the error inline
```

Text fallback: a signed-out visitor is sent straight to Cognito and returns to `/`. The app stores the tokens and calls the API. After the access token expires, the next call gets a 401 and the page shows an error. The app does not redirect.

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
  A->>DB: find account, get item, request, customer
  A-->>W: pre-signed PUT URL and s3_key
  W->>S3: PUT file
  W->>G: POST upload-complete
  G->>A: verified claims
  A->>S3: HeadObject
  A->>DB: set s3_bucket, s3_key
```

Text fallback: the API resolves the provider account, checks that it owns the item, signs a PUT URL, the browser uploads, and the confirm call checks the object exists and saves its location. The confirm call needs a valid token, so a token that expires during a long upload leaves the item without it.

### Send links and download

```mermaid
sequenceDiagram
  participant W as Web app
  participant A as digitize-api
  participant DB as DynamoDB
  participant M as SES
  participant C as Customer
  participant D as digitize-download
  participant CG as Cognito
  W->>A: POST send-links
  A->>DB: get request, customer, items
  A->>DB: put one link per file
  A->>M: email customer
  A->>DB: set status
  C->>D: GET /d/token
  D->>DB: get link and item
  D->>DB: mark downloaded (first time only)
  D->>DB: get request, customer, account
  D->>CG: AdminGetUser for provider email
  D->>M: notice to provider
  D->>DB: update request status
  D-->>C: 302 to pre-signed GET
```

Text fallback: send-links writes tokens, emails the customer and sets status. A download checks the token, marks the first download, finds the owning provider's email, sends the notice, updates status and redirects. A customer with no owner gets no notice.

## Design Decisions and Implications

- Links go through the app so downloads can be tracked (HLD D1). The route needs no sign-in and must stay that way.
- Fixed table names mean a key-schema change requires a replacement, which CloudFormation refuses for custom-named resources. Adding a GSI or an attribute does not replace a table.
- Changing user pool sign-in settings can replace the pool, which is `DESTROY`.
- For `landing-token-expiry`: a public home page needs a route outside `RequireAuth`, and the guard's signed-out behaviour has to change. Keeping the OIDC callback on `/` needs no Cognito URL change, but the page at `/` must then handle `?code&state` and send signed-in users to the list. Links to the list point to `/` (`Layout.tsx`, `CustomerDetailPage.tsx`, the `*` route).
- A home-page graphic can be inline SVG or a Vite asset. There is no CSP, image asset or `public/` directory.
