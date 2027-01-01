# Unit Test Instructions

## Framework

Vitest 2 with jsdom and Testing Library, already configured in `packages/frontend/vitest.config.ts`. No new dependencies.

## Run command (from the workspace root)

`npm test --workspace @digitize/frontend -- src/__tests__/home-and-session.test.tsx`

Existing frontend tests, to confirm nothing broke:

`npm test --workspace @digitize/frontend -- src/__tests__/StatusBadge.test.tsx src/__tests__/utils.test.ts`

Type check and build:

`npm run build --workspace @digitize/frontend`

## Coverage

No coverage floor applies. One test per functional requirement, about 11 tests.

## Mocking

- Mock `react-oidc-context` `useAuth` to set signed-in, signed-out, loading, error and expired states.
- Mock the customer list page so routing tests make no API calls.
- Stub `window.location` so `assign` can be inspected. Stub `fetch` for the 401 case.
- Reset the session module's leaving state and clear `sessionStorage` between tests.

## Test data

Inline fake config and user objects. No real credentials.
