## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - packages/backend/ (handlers, lib, tests, emulator script, config)
  - packages/frontend/ (all source, tests, config)
  - packages/infra/ (app, constructs, test, fixture, config)
  - docs/ (all markdown specs)
  - package.json, README.md, .gitignore
- **Skimmed only**:
  - package-lock.json (locked versions of main dependencies only)
  - docs/digitize-media-service-aws-icons.drawio (diagram labels only)
- **Left out**:
  - node_modules/, dist/, cdk.out/, coverage/ (dependencies and build output)
  - AI-DLC install and workspace directories

### Packages Found
- digitize (root) - npm workspace root - JSON - scripts across the three packages
- @digitize/backend - two Lambda handlers - TypeScript - staff API and public download
- @digitize/frontend - SPA - TypeScript/React - staff web app
- @digitize/infra - CDK app - TypeScript - one stack, `digitize-stack`

### Build System
- **Type**: npm workspaces; Vite (frontend), `tsc --noEmit` (typechecks), CDK `NodejsFunction`/esbuild (Lambda bundles)
- **Config Files**: package.json (x4), tsconfig files, vite/vitest configs, packages/infra/cdk.json
- **Build Dependencies**: infra bundles backend handlers from source and uploads frontend/dist, so the frontend builds before synth

### APIs Discovered
- REST (JSON, Cognito JWT) - packages/backend/src/handlers/api.ts, packages/infra/lib/api.ts - 9 routes
- Public HTTP - packages/backend/src/handlers/download.ts - 1 route, `GET /d/{token}`

### Frameworks & Libraries
- See the version table in technology-stack.md: React 19.3.1, Vite 6.4.6, aws-cdk-lib 2.279.0, AWS SDK v3 3.1197.0, react-oidc-context 3.3.1, Vitest 2.1.9

### Test Coverage
- **Test Directories**: packages/backend/src/__tests__/, packages/frontend/src/__tests__/, packages/infra/test/
- **Test Frameworks**: Vitest, Testing Library, CDK assertions
- **Coverage Config**: absent

### Code Quality Indicators
- **Linting**: no ESLint or Prettier config found (two `eslint-disable` comments exist)
- **CI/CD**: none found
- **Documentation**: README and detailed specs in docs/; short doc comments in source

### Technical Debt Signals
- No owner attribute on any record; no route checks ownership (repo.ts, api.ts)
- `listCustomers` scans the whole table (repo.ts:52)
- Serializers return every stored attribute (serialize.ts:18-22)
- One global `NOTIFY_EMAIL` (download.ts:100, infra/lib/api.ts:91)
- Cognito `accountRecovery: EMAIL_ONLY` (infra/lib/auth.ts:56)
- `RemovalPolicy.DESTROY` on tables, buckets and user pool
- No handler, repository, email or storage tests

## Handoff Summary
- **Intent-relevant finding**: The system has no notion of a data owner. `api.ts:325` reads the JWT `sub` only to check it exists and never passes it on; all nine staff routes (api.ts:64-312) read and write any record, and `listCustomers` scans every row (repo.ts:47-64). Download notices go to the single `NOTIFY_EMAIL` (download.ts:100).
- **Risks / follow-up**:
  - Requests and items reach a customer only by chain (item -> request -> customer), so an ownership check must follow the chain and deny when a link is missing (api.ts:137-140 currently returns a request whose customer is absent).
  - The access token carries `sub` but no email, and the download Lambda has no token, so the owner's notice address needs a stored or looked-up source.
  - Changing a table's key schema or pool sign-in settings would replace a custom-named resource; all are `DESTROY`.
  - Cognito email account recovery is enabled, but password reset by email is out of scope.
  - No migration tooling exists for moving current data to the owner's account.
  - infra/test/stack.test.ts:61 asserts exactly 4 tables and line 105 exactly 9 `/api/` routes.
