# Requirements: Multi-user support

Sources: `intent-statement`, `business-overview`, `architecture`, `code-structure`, the project description and `docs/digitize-multi-user-support.md`, and this stage's answers ([RA-Q1] to [RA-Q5]).

## Intent Analysis

The app is built for one business, and every signed-in account sees the same data (`business-overview`). The goal is to let separate digitizing providers use one app, each with private customers, so it can be offered to them as a service or product (`intent-statement`). This is a change to an existing system, affecting data, the staff API, notices and infrastructure (`architecture`).

## Functional Requirements

### FR1: Provider accounts

- FR1.1: Each provider signs in with their own account. Accounts are set up for them; there is no self sign-up and no admin screen. Pass: two accounts created without a screen in the app can both sign in.
- FR1.2: Password reset by email stays switched on as it works today. Nothing new is built for it. [RA-Q1]

### FR2: Ownership and separation

- FR2.1: Every customer belongs to exactly one provider, set from the signed-in account when the customer is added. Service requests, items, files and download links belong to the provider who owns the customer.
- FR2.2: A provider's customer list shows only their own customers. Pass: provider B's list contains none of provider A's customers.
- FR2.3: A provider cannot see or change another provider's records, even by supplying an ID directly. This covers every staff route that takes a customer, request or item ID, including adding requests and items, uploading files and sending links. Pass: each such call by provider B with provider A's ID is refused with the same response as an unknown ID, and nothing changes. A record with no owner, such as data from before this change, appears in no provider's list and is refused the same way. Old download links for such records are not required to work, and no provider is notified for them.

### FR3: Download notices

- FR3.1: The first-download notice goes to the sign-in email address of the provider who owns the job. When creating a provider account, the app owner also verifies that provider's email address with the email service, so it can receive notices while the service is in test mode. Pass: the address of a newly created provider is verified, and downloading a file of provider A's job notifies provider A and no other provider. [RA-Q2]
- FR3.2: Customers keep downloading through their emailed link without an account.

## Non-Functional Requirements

- NFR1 (Security): The owner of a record is decided on the server from the verified sign-in token. A value sent by the browser never sets or changes it.
- NFR2 (Security): API responses do not expose provider ownership identifiers.
- NFR3 (Testability): Automated tests check the refusal in FR2.3 for every staff route that takes a record ID, and the list filtering in FR2.2. An automated test checks FR3.1: downloading provider A's file sends the notice to provider A's address and no other. The existing tests stay green, updated only where this change adds tables or routes.

## Constraints

- The change builds on the existing TypeScript monorepo, Cognito sign-in, HTTP API, Lambda, DynamoDB, S3 and email service (`architecture`, `code-structure`).
- Table definitions are kept in two places (infrastructure and local emulator setup), and a key or index change needs both (`code-structure`).
- Some changes to table keys or sign-in settings would replace the resource and erase its contents or accounts (`architecture`).

## Assumptions

- One sign-in account is one provider. Rationale: the chosen description of users is separate providers with private customers, and shared staff accounts were not chosen.

## Out of Scope

- Migrating the existing data as part of the deploy. It is test data and may be discarded or left unused. This replaces the Intent Capture success measure that the existing data moves to your account. A manual script, `packages/backend/scripts/migrate-data.mjs`, was added later at your request. [RA-Q3] [RA-Q4] [RA-Q5]
- People signing up on their own.
- New password reset features (the existing reset by email stays).
- Sign-in with Google or another outside account.
- An admin screen for managing users.

## Open Questions

- Emails to customers name no provider and have no reply address, so a reply does not reach the owning provider. This was accepted as an open point at Intent Capture and is not required here.
- An older project note records an unresolved email permission error in the test environment (not verified). It could stop notices reaching providers.
