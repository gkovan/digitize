## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-31T04:34:24Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | README.md > Provider accounts | Customers are tied to the account's Cognito `sub` (`handlers/api.ts` sets `owner_id` from it). If a provider account is deleted and created again with the same email, it gets a new `sub` and all of that provider's customers disappear from them. The README gives a 3-day temporary password but no way to reissue it, which invites deleting and recreating the account. | Add a note: do not delete and recreate a provider account that has customers. Reissue an expired temporary password with `admin-create-user --message-action RESEND`. | Resolved (reviewer) |
| R-02 | Minor | docs/digitize-backend-api.md and docs/digitize-infrastructure.md > customer list, download notice, settings and deploy sections | The specs still describe a list of all customers by full scan (backend-api line 98), `NOTIFY_EMAIL` (lines 226 and 269) and `-c notifyEmail` as required (infrastructure lines 248, 271 to 281). The README and the handler headers point readers to these files. The code summary mentions only the `NOTIFY_EMAIL` part. | Decide whether to update the two specs now, including per-provider listing, the ownership refusals and the download function's Cognito permission, or to accept them as out of date. | Unresolved |
| R-03 | Minor | packages/backend/scripts/create-account.mjs > createAccount, "already linked to account" refusal | A mistaken create cannot be undone with the script. If a login is deleted and the plain create command is run for the same or a new email, it makes a new empty account. The corrective `--account-id <old id>` run is then refused because that login is already linked to the new account. The script has no unlink or remove option and README gives no steps, so the provider cannot reach their customers until someone deletes the new row in `digitize-account` by hand. The same applies to the two-accounts-for-one-login case noted in the code summary. | Add to README how to recover (delete the unwanted `digitize-account` row with `aws dynamodb delete-item`, then run the re-link command), or add an option to the script that removes an account that has no customers. | New |

> R-01 Reviewer note: Customers are now tied to the account's own UUID (`owner_id` = `account_id`). `create-account.mjs --account-id` re-links an account to a new login, and an API test shows the customers stay with it. README covers replacing a login and reissuing a temporary password with `--message-action RESEND`.

> R-02 Reviewer note: `docs/digitize-infrastructure.md` still requires `notifyEmail` and describes four tables, and `docs/digitize-backend-api.md` still sends notices to `NOTIFY_EMAIL`. Neither describes provider accounts. The code summary now lists this under Open Items.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npm run test -w packages/backend` with the five test files in unit-test-instructions.md | PASS: 5 files, 38 tests | The account, ownership, notice and script tests pass against mocks. |
| `npm run test -w packages/infra -- test/stack.test.ts` | PASS: 10 tests | Five tables, nine routes, read-only account grants and the single `AdminGetUser` grant match the summary. |

### Summary

Ownership now follows a permanent account UUID through the API, download notice, script and infrastructure, and I found nothing that blocks approval. Before approving, weigh the missing recovery path for a mistakenly created account and the two specs that are still out of date. I did not run the typecheck or the older tests, and the account script and Cognito lookup are tested only against mocks.
