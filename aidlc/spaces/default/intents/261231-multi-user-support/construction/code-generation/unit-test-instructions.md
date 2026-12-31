# Unit Test Instructions: Multi-user support

## Setup

Vitest, already configured in each workspace. Install with `npm install` from the workspace root. No AWS account or emulator is needed.

## Run

```bash
npm run test -w packages/backend -- src/__tests__/repo.test.ts src/__tests__/users.test.ts src/__tests__/api-ownership.test.ts src/__tests__/download-notice.test.ts src/__tests__/create-account.test.ts
```

```bash
npm run test -w packages/infra -- test/stack.test.ts
```

Before the first new test exists, `npm run test -w packages/backend` confirms the runner works.

## Coverage

No coverage floor for this scope. One test or more per requirement; the existing tests stay green.

## Mocking

Use `vi.mock` for `lib/repo.js`, `lib/email.js`, `lib/storage.js` and `lib/users.js` in handler tests. In `repo.test.ts`, stub the DynamoDB document client's `send`.

## Test data

Two fixed provider IDs (`provider-a`, `provider-b`) and fixed UUIDs for one customer, request and item, built in the test files. No shared fixtures or network calls.
