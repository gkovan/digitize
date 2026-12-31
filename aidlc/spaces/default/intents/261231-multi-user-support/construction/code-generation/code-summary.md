# Code Summary: Multi-user support

## Files Created and Modified

Created, in `packages/backend/`: `scripts/create-account.mjs`, `scripts/create-account.d.mts`, `src/lib/ownership.ts`, `src/lib/users.ts`, `src/__tests__/repo.test.ts`, `src/__tests__/users.test.ts`, `src/__tests__/api-ownership.test.ts`, `src/__tests__/download-notice.test.ts`, `src/__tests__/create-account.test.ts`.

Modified:

- Root: `README.md`, `package.json`, `package-lock.json`
- Backend: `package.json`, `scripts/emulator-setup.mjs`, `src/handlers/api.ts`, `src/handlers/download.ts`, `src/lib/config.ts`, `src/lib/repo.ts`, `src/lib/serialize.ts`, `src/lib/types.ts`
- Infra: `package.json`, `cdk.json`, `bin/digitize.ts`, `lib/api.ts`, `lib/data.ts`, `lib/digitize-stack.ts`, `lib/ses.ts`, `test/stack.test.ts`

## Key Decisions

- A provider is an account with its own UUID (`account_id`), linked to one Cognito login, in the new `digitize-account` table. Both Lambdas can only read it.
- Ownership is stored only on the customer (`owner_id`, holding the `account_id`). Requests, items and links are followed up to it.
- The API looks up the account from the token's `sub` and answers 403 when there is not exactly one.
- `create-account.mjs` checks for an existing link with a consistent scan, not the `cognito_sub-index`, so an account written moments earlier is seen.
- The customer list queries `owner_id-index` instead of scanning the table.
- A refused record returns the same 404 message as an unknown ID of that type.
- The download Lambda reads the owner account, then its login's email from Cognito, at send time.
- `NOTIFY_EMAIL` and `notifyEmail` are removed.

## Test Coverage

| Check | Before | After |
|---|---|---|
| Backend tests | 26 passed | 64 passed |
| Frontend tests | 4 passed | 4 passed |
| Infra tests | 7 passed | 10 passed |
| Typecheck, all workspaces | clean | clean |

No tests were left unrun.

## Deviations from the Plan

- `notifyEmail` was also removed from `packages/infra/cdk.json` and the `build` script in `packages/infra/package.json`.
- Added `scripts/create-account.d.mts` so the script's test typechecks.

## Before and After Deploying

- Run the account script for each provider, including logins that already exist, and verify their email in SES (README).
- An existing local emulator `digitize-customer` table must be recreated to get the new index.
- Existing records have no owner and appear to no provider.
- The account script and the Cognito email lookup are tested only against mocks. Run the script once and check one real first-download notice after deploying.

## Open Items

- `docs/digitize-infrastructure.md` and `docs/digitize-backend-api.md` still describe `NOTIFY_EMAIL` and do not describe provider accounts.
- One login per account is enforced by the script, not by the database; two simultaneous runs for one login could create two accounts, and that login is then refused.
- `npm install` also updated shared AWS SDK packages in `package-lock.json`.
- npm reports 8 vulnerabilities (3 moderate, 2 high, 3 critical); not checked.
