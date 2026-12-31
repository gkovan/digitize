# Code Generation Plan: Multi-user support

## Summary

- Builds: per-provider ownership of customers, tied to an account UUID that survives recreating a login, and download notices to the owning provider.
- Touches: backend handlers and lib, a new account table and account script, infra tables and permissions, emulator setup, README.
- Tests: about 25 unit tests (ownership refusals, list filtering, account lookup and linking, notice routing) and an updated stack test.

## Design

- A provider is an account with its own UUID (`account_id`), linked to one Cognito login. Customers are tied to `account_id`, not to the login's `sub`.
- New table `digitize-account`: partition key `account_id`, attribute `cognito_sub`, index `cognito_sub-index`. Re-linking an account to a new login is one update, and its customers stay with it.
- The API takes `sub` from the verified token and looks up the account (NFR1). A login with no account, or with more than one, is refused with 403.
- `packages/backend/scripts/create-account.mjs` creates the login and the account together, links an existing login, or re-links an account to a new login. Only this script writes the table; both Lambdas can only read it.
- A Cognito custom attribute holding the UUID was rejected: the access token does not carry it, users cannot be searched by it for the notice, and users could change it unless the app client were restricted.
- `digitize-customer` items have `owner_id`, holding the `account_id`. Requests, items, files and links belong to a provider through their customer, so they gain no field.
- A new index `owner_id-index` on the customer table (key `owner_id`, sort `created_at`) lists a provider's customers and replaces the full table scan. Adding an index does not replace the table. Ownerless records are not in the index.
- Every route that takes an ID loads the chain up to the customer and compares `owner_id`. A missing record, an ownerless one and another provider's all return the same 404 message as an unknown ID.
- The download Lambda reads the owner's account row, then the login's current email from Cognito (`AdminGetUser`), when it sends the notice.
- `NOTIFY_EMAIL` and the `notifyEmail` setting are removed, since no record uses them any more. On deploy this removes the SES identity of the old notify address if it differed from the sender; a provider using that address must verify it again.
- No data migration. Password reset is unchanged (FR1.2).

## Steps

- [ ] Step 1: Add dependency with `npm install @aws-sdk/client-cognito-identity-provider -w packages/backend`.
- [ ] Step 2: Verify the existing test runner (`npm run test -w packages/backend`) and record the baseline for all workspaces (`npm run test`).
- [ ] Step 3: Data model: add `owner_id?: string` to `Customer` in `lib/types.ts`; add `owner_id-index` in `infra/lib/data.ts` and `backend/scripts/emulator-setup.mjs`. (FR2.1)
- [ ] Step 4: Repository: replace `listCustomers` with `listCustomersByOwner(ownerId)`, a paginated query on the index, newest first. (FR2.2)
- [ ] Step 5: Repository test: the query names the index and owner key and follows pagination. (FR2.2)
- [ ] Step 6: Business logic: new `lib/ownership.ts` with owned loaders for customer, request and item; new `lib/users.ts` returning a provider's email from Cognito; `serializeCustomer` drops `owner_id`. (FR2.1, FR2.3, NFR2)
- [ ] Step 7: API: in `handlers/api.ts`, take the owner from the token, set it on new customers, filter the list and use the owned loaders on all seven ID routes. A value in the request body never sets it. (FR2.1 to FR2.3, NFR1)
- [ ] Step 8: API tests: provider B is refused on each of the seven ID routes with the unknown-ID response and nothing is written; ownerless records are refused; the list is filtered; the body cannot set the owner; responses omit `owner_id`. (FR2.1 to FR2.3, NFR1 to NFR3)
- [ ] Step 9: Download notice: in `handlers/download.ts`, send to the owning provider's email; send none for an ownerless record; a failed lookup or send is logged and the download still works. (FR3.1, FR3.2)
- [ ] Step 10: Download tests: the notice for provider A's file goes to A only; no notice without an owner; the redirect still happens when the lookup fails. (FR3.1, FR3.2, NFR3)
- [ ] Step 11: Infrastructure: give the download Lambda `USER_POOL_ID` and `cognito-idp:AdminGetUser` on the user pool only; remove `NOTIFY_EMAIL`, `notifyEmail` and the notify identity (`api.ts`, `ses.ts`, `digitize-stack.ts`, `bin/digitize.ts`, `config.ts`, root `package.json` deploy script).
- [ ] Step 12: Infrastructure tests: update `test/stack.test.ts` for the new index and permission; still 4 tables and 9 routes.
- [ ] Step 13: Documentation: update `README.md` (creating provider accounts with the CLI and verifying each provider's email in SES, per FR1.1 and FR3.1; remove `NOTIFY_EMAIL`).
- [ ] Step 14: Run typecheck and all tests, write the code summary and traceability.
- [x] Step 15: Data model: add `Account` (`account_id`, `cognito_sub`) to `lib/types.ts`; add the `digitize-account` table and `cognito_sub-index` in `infra/lib/data.ts` and `emulator-setup.mjs`; add `ACCOUNT_TABLE` to `lib/config.ts`. (FR2.1)
- [x] Step 16: Repository: `getAccount(accountId)` and `findAccountBySub(sub)`, with tests. (FR2.1)
- [x] Step 17: API and download: the owner is the signed-in login's `account_id` (403 when it has no single account); the notice goes to the email of the owner account's login. Update and extend the API and download tests, including that an account re-linked to a new `sub` keeps its customers. (FR2.1 to FR2.3, FR3.1, NFR1, NFR3)
- [x] Step 18: Account script `scripts/create-account.mjs` (create, link an existing login, re-link with `--account-id`; refuse a login already linked to another account), with tests in `src/__tests__/create-account.test.ts`. (FR1.1)
- [x] Step 19: Infrastructure: `ACCOUNT_TABLE` and read-only grants for both Lambdas, an `AccountTableName` output; stack test expects 5 tables and 9 routes.
- [x] Step 20: README: create, link and re-link accounts with the script; do not delete and recreate a login without re-linking; how to reissue a temporary password. Run typecheck and all tests, update the code summary.

## Story Traceability

No user stories. Steps trace to requirement IDs in `requirements.md`: FR1.1 (13), FR1.2 (no change), FR2.1 to FR2.3 (3 to 8), FR3.1 and FR3.2 (9 to 11, 13), NFR1 to NFR3 (6 to 10).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "poc",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:b5e4d65f5800aa1399d2f9bd6bc2f805885840bf8f9faf9397d3fe5807088af1",
  "contract_sha256": "sha256:db464c3ba9d9d91b12bad902bab117a688bd6f9f9ca4d69ca7e8e7dba450b71d"
}
```
