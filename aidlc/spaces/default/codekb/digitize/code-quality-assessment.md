# Code Quality Assessment

## Tests

Vitest; no coverage configuration. Tests were not run. Backend test coverage is judged by file name only.

| Package | Test files | Not covered |
|---|---|---|
| backend | ids, status, validation, repo, users, api-ownership, download-notice, create-account, migrate-data | not assessed |
| frontend | `formatUtc` (utils), StatusBadge | routing, `RequireAuth`, `Layout` sign-out, pages, API client, upload |
| infra | bucket privacy, names, 5 tables, authorizer per route, owner and login indexes, account-table and user-lookup grants, environments, email recovery, PITR | callback and logout URLs, token validity, response headers |

`packages/infra/test/stack.test.ts` asserts the table count; adding a table changes it.

## Tooling

- Strict TypeScript. No ESLint or Prettier configuration and no CI pipeline found. Deploy is `npm run deploy:dev|prod`.
- The frontend `typecheck` script runs `tsc --noEmit` on a `tsconfig.json` with `files: []` and only references, so by TypeScript semantics it checks no source (not run). `build` (`tsc -b`) does check it.
- README is detailed; most modules have short doc comments. Parts of `docs/` are cut off (transcribed from video, earlier scan).
- No TODO/FIXME/HACK or eslint suppressions in `frontend/src` or `infra/lib`.

## Strengths

Small single-purpose modules, one backend error path, input validation at the API, private buckets, tokens never logged.

## Gaps for the landing-token-expiry intent

| Gap | Where |
|---|---|
| Access token expiry is not handled | `main.tsx` (`automaticSilentRenew: false`), `lib/api.ts` |
| No central 401 handling; each page shows the message | `lib/api.ts`, `pages/` |
| Every route forces sign-in; no public page | `App.tsx`, `RequireAuth.tsx` |
| Sign-out can race with the guard's sign-in redirect (inferred) | `Layout.tsx`, `RequireAuth.tsx` |
| No tests protect auth or routing | `frontend/src/__tests__/` |
| Sign-in cannot be checked from a local server | `infra/lib/digitize-stack.ts` |

## Other technical debt

| Item | Where |
|---|---|
| Duplicated `errorMessage` / `msg` helpers | the three pages |
| `DESTROY` on tables, buckets and user pool; no bucket versioning | infra/lib |
| Email account recovery enabled (a test keeps it on) | `infra/lib/auth.ts` |
| No alarms, access logs or log retention | infra/lib |
| Shared throttle across public and staff routes | `infra/lib/api.ts` |

From the earlier scan of the backend, which has changed since and was not re-verified:

| Item | Where |
|---|---|
| Request and item queries do not paginate (1 MB page limit) | `repo.ts` |
| Replacing a file keeps the old downloaded flag | `repo.ts`, `setItemFile` |
| A lost download notice is never retried | `download.ts` |
| Links cannot be revoked; link rows remain after a failed send | `api.ts`, `handleSendLinks` |
| Object keys with customer names are logged | `storage.ts` |
