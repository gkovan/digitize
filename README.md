# Digitize

A web app for a small media digitization business. Staff record customers,
service requests and media items, upload one digitized file per item to S3, and
email customers time-limited download links. Opening a link records the first
download and notifies the business.

Built from the specs in [`docs/`](docs/). See `docs/digitize-main.md` for the
index.

## Layout

npm workspaces monorepo:

| Package | Contents |
|---|---|
| `packages/frontend` | Staff SPA — React 19, React Router 7, Vite, Tailwind 4, shadcn/ui, Cognito OIDC (PKCE) |
| `packages/backend` | Two Lambda handlers (`api.ts`, `download.ts`) plus shared libraries |
| `packages/infra` | AWS CDK v2 stack (`digitize-stack`): DynamoDB, S3, CloudFront, Cognito, SES, API Gateway HTTP API, Lambda |

## Architecture

- **CloudFront + S3 (web bucket, OAC)** serves the staff SPA and `config.json`.
- **Cognito** (`digitize-staff`, no self sign-up) authenticates staff; the SPA
  uses the authorization-code + PKCE flow.
- **API Gateway HTTP API** (`digitize-api`) exposes nine JSON `/api/*` routes
  behind a Cognito JWT authorizer, plus the public `GET /d/{token}` download
  route.
- **Lambda** `digitize-api` (staff) and `digitize-download` (public links), both
  Node.js 22 on ARM64.
- **DynamoDB** four tables: `digitize-customer`, `digitize-service-request`,
  `digitize-item`, `digitize-download-link` (TTL on `ttl_epoch`).
- **S3 files bucket** holds digitized files; access only via 15-minute
  pre-signed URLs. Uploads go straight from the browser with a pre-signed PUT.
- **SES** sends the customer link email and the business download notice.

## Develop

```bash
npm install
npm run test         # all workspaces
npm run typecheck    # all workspaces
```

Frontend dev server (needs a `public/config.json` pointing at a deployed API):

```bash
npm run dev -w packages/frontend
```

## Deploy

Requires an AWS account, the active profile's credentials, and a
CDK-bootstrapped account (`cdk bootstrap`). Node ≥ 22.12.

```bash
export SENDER_EMAIL=sender@example.com   # SES From address
export NOTIFY_EMAIL=owner@example.com    # business download-notice address
npm run build     # builds the SPA, typechecks the backend, synthesizes the stack
npm run deploy    # builds the SPA then runs cdk deploy with the -c email values
```

After deployment:

1. Click the SES verification links sent to `SENDER_EMAIL` (and `NOTIFY_EMAIL`).
2. While the account is in the SES sandbox, verify customer addresses too, or
   request SES production access.
3. Create staff users in the output `UserPoolId`, e.g.
   `aws cognito-idp admin-create-user ...`.
4. Open the output `WebUrl`.

Stack outputs: `WebUrl`, `ApiUrl`, `UserPoolId`, `FilesBucketName`.

## Notes

- Every data resource uses `RemovalPolicy.DESTROY` (proof-of-concept setting).
  Before real customer use, retain the data resources — see
  `docs/DIGITIZE-HLD-from-video.md`, implementation step 3.
- `config.json` holds only public identifiers; there are no secrets in the
  deployed frontend. Lambdas use their IAM execution roles.
