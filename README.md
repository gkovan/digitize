# Digitize

A web app for media digitization providers. Each provider records their own
customers, service requests and media items, uploads one digitized file per item
to S3, and emails customers time-limited download links. A provider sees only
their own records. Opening a link records the first download and notifies the
provider who owns the job.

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
- **DynamoDB** five tables: `digitize-customer`, `digitize-service-request`,
  `digitize-item`, `digitize-download-link` (TTL on `ttl_epoch`) and
  `digitize-account` (provider accounts).
- **S3 files bucket** holds digitized files; access only via 15-minute
  pre-signed URLs. Uploads go straight from the browser with a pre-signed PUT.
- **SES** sends the customer link email and the provider's download notice.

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

Two environments are set up, both in account `185760548857`:

| Environment | Region | Command |
|---|---|---|
| PROD | `us-east-1` | `npm run deploy:prod` |
| DEV | `us-west-1` | `npm run deploy:dev` |

Each has its own tables, user pool and buckets (DEV bucket names end in `-dev`),
so provider accounts and data are separate.

Requires credentials for that account, Node ≥ 22.12, and both regions
CDK-bootstrapped once:

```bash
cdk bootstrap aws://185760548857/us-east-1
cdk bootstrap aws://185760548857/us-west-1
```

```bash
export SENDER_EMAIL=sender@example.com   # SES From address
npm run build        # builds the SPA, typechecks the backend, synthesizes the DEV stack
npm run deploy:dev   # or: npm run deploy:prod
```

A plain `cdk` command in this account needs `-c env=dev` or `-c env=prod`. SES
identities and the sandbox are per region, so do the email steps below in each
environment's region (`export AWS_REGION=us-west-1` for DEV).

After deployment:

1. Click the SES verification link sent to `SENDER_EMAIL`.
2. While the account is in the SES sandbox, verify customer addresses too, or
   request SES production access.
3. Create the provider accounts (see below).
4. Open the output `WebUrl`.

Stack outputs: `WebUrl`, `ApiUrl`, `UserPoolId`, `AccountTableName`,
`FilesBucketName`.

## Provider accounts

There is no self sign-up and no admin screen. A provider is an account with its
own ID, linked to one Cognito login. Customers belong to the account, so a login
can be replaced without losing them. A login that is not linked to exactly one
account is refused (403).

Create one account per provider with the script, using your AWS profile and
region and the output `UserPoolId`:

```bash
node packages/backend/scripts/create-account.mjs \
  --user-pool-id <UserPoolId> \
  --email provider@example.com
```

It creates the login and the account together and prints the account ID; keep
it. Cognito emails a temporary password, valid for 3 days. If the login already
exists and has no account, the same command links it.

To send a new temporary password before the provider's first sign-in (for
example, after the old one expired):

```bash
aws cognito-idp admin-create-user \
  --user-pool-id <UserPoolId> \
  --username provider@example.com \
  --message-action RESEND
```

### Replacing a login

Do not delete and recreate a login without re-linking: the new login has no
account, so the provider cannot reach their customers. Re-link the account to the
new login (created if it does not exist yet):

```bash
node packages/backend/scripts/create-account.mjs \
  --user-pool-id <UserPoolId> \
  --email new-address@example.com \
  --account-id <AccountId>
```

The previous login, if it still exists, can no longer use the app. If you did not
keep the account ID, `aws dynamodb scan --table-name digitize-account` lists each
account with the `sub` of its login.

### Download notices

Download notices go to the email of the account's login. While SES is in the
sandbox, verify that address too, and click the link SES sends to it:

```bash
aws sesv2 create-email-identity --email-identity provider@example.com
```

Skip this for an address that is already verified, such as `SENDER_EMAIL`.

Upgrading a deployment that had `NOTIFY_EMAIL`: if that address differed from
`SENDER_EMAIL`, the deploy removes its SES identity. Verify it again if a
provider uses it. Logins created before provider accounts existed are refused
until you run the account script for each one. Customers recorded before
per-provider ownership have no owner and appear for no provider.

### Moving existing data to an account

Customers recorded before per-provider ownership have no owner and appear for no
provider. To give them to one account, deploy, create the account, then run:

```bash
export AWS_REGION=us-east-1   # the region that holds the data
node packages/backend/scripts/migrate-data.mjs --account-id <AccountId>          # report only
node packages/backend/scripts/migrate-data.mjs --account-id <AccountId> --apply  # write
```

It sets `owner_id` on customers that have none and changes nothing else, so it is
safe to run again. Their requests, files and download links follow them.

## Notes

- Every data resource uses `RemovalPolicy.DESTROY` (proof-of-concept setting).
  Before real customer use, retain the data resources — see
  `docs/DIGITIZE-HLD-from-video.md`, implementation step 3.
- `config.json` holds only public identifiers; there are no secrets in the
  deployed frontend. Lambdas use their IAM execution roles.
