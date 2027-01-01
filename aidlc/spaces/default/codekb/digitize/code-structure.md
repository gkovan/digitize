# Code Structure

## Layout

```
package.json               npm workspaces root
packages/backend/src/
  handlers/                api.ts (9 routes), download.ts (public route)
  lib/                     repo, ownership, users, storage, email, validation, ids, serialize, status, http, config, logger, types
  __tests__/               9 test files
packages/backend/scripts/  emulator-setup, create-account, migrate-data
packages/frontend/src/
  main.tsx, App.tsx        bootstrap, OIDC settings, routes
  index.css                Tailwind theme tokens (light only)
  pages/                   Customers, CustomerDetail, RequestDetail
  components/              RequireAuth, Layout, NewCustomerForm, ItemUpload, StatusBadge, ui/
  lib/                     api, config, types, upload, utils
  __tests__/
packages/infra/
  bin/digitize.ts          CDK app
  lib/                     digitize-stack, environments, data, storage, web, auth, ses, api
  test/                    stack.test.ts
docs/                      specs, HLD, diagram, runbooks/
```

## Code patterns

- **Backend**: a route-key map dispatches to handler functions, which call `lib/repo.ts` and `lib/ownership.ts`; there is no service layer. Errors are `HttpError` thrown and mapped in one place. Logs are JSON lines.
- **Infrastructure**: one construct per concern, wired in `digitize-stack.ts`.
- **Frontend**: each page holds its own `loading | error | loaded` state and calls the API through `useApi()`. There is no shared data cache. Components and pages use named exports; only `App` is a default export.
- **Types** are duplicated between `backend/src/lib/types.ts` and `frontend/src/lib/types.ts`.
- **Table definitions** are duplicated between `infra/lib/data.ts` and `backend/scripts/emulator-setup.mjs`; a key or index change needs both.

## Conventions

- Strict TypeScript, ES modules (`.js` import suffix in backend and infra), `@/` alias in the frontend.
- Stored and API field names are `snake_case`.
- Interactive elements and page states carry `data-testid`.
- AWS resource names are prefixed `digitize-` (`docs/digitize-naming-conventions.md`).
