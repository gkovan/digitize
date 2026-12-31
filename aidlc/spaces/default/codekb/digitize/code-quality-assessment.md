# Code Quality Assessment

## Tests

Vitest; no coverage configuration. Tests were not run.

| Package | Covered | Not covered |
|---|---|---|
| backend | ids, status, validation | handlers, repo, storage, email |
| frontend | formatUtc, StatusBadge | pages, auth, API client, upload |
| infra | bucket privacy, names, PITR, authorizer on routes | IAM grants, pool settings |

`packages/infra/test/stack.test.ts` asserts exactly 4 tables (line 61) and 9 `/api/` routes (line 105); adding either changes these tests.

## Tooling

- Strict TypeScript. No ESLint or Prettier configuration and no CI pipeline found.
- README and `docs/` specs are detailed and match the code where checked. Parts of the docs are cut off (transcribed from video).

## Strengths

Small single-purpose modules, one error path, input validation at the API, private buckets, tokens never logged.

## Gaps for the multi-user intent

| Gap | Where | Impact |
|---|---|---|
| No owner on any record | `architecture.md`, Data Model | Providers cannot be told apart |
| No ownership check on any staff route | `api-documentation.md` | Any account reads and changes everything, including uploads and sending mail |
| Customer list is a full table scan | `repo.ts:47-64` | Lists all providers' customers |
| Serializers pass through all attributes | `lib/serialize.ts` | An owner ID would be returned |
| One global notice address | `download.ts:100`, `infra/lib/api.ts:91` | Customer details would reach the wrong provider |
| Owner's email not available to the download Lambda | `architecture.md`, Authentication | A source for the notice address is needed |
| Email account recovery enabled | `infra/lib/auth.ts:56` | Password reset by email is out of scope |
| No migration tooling | `backend/scripts/` holds only emulator setup | Existing records need an owner assigned |

Existing customers, requests, items and unexpired links must keep working after the move.

## Other technical debt

| Item | Where |
|---|---|
| `DESTROY` on tables, buckets and user pool; no bucket versioning | infra/lib |
| Request and item queries do not paginate (1 MB page limit) | `repo.ts` |
| Replacing a file keeps the old downloaded flag | `repo.ts`, `setItemFile` |
| A lost download notice is never retried | `download.ts` |
| Links cannot be revoked; link rows remain after a failed send | `api.ts`, `handleSendLinks` |
| No alarms, access logs or log retention; object keys with customer names are logged | infra/lib, `storage.ts` |
| Shared throttle across public and staff routes | `infra/lib/api.ts` |
| Access token expiry is not handled in the app | `main.tsx` (`automaticSilentRenew: false`) |
