## Developer Code Scan Results

Repo: `digitize`. Snapshot commit: `303ca452390de487c27b17e70a0d0a1f6d57167a` (matches HEAD at scan time). Breadth: focused. Depth: Minimal. Read-only: no tests, builds or programs were run.

### Scan Coverage
- **Analyzed deeply**:
  - `packages/frontend/src/` (all files)
  - `packages/frontend/index.html`, `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`
  - `packages/infra/lib/` (all files)
- **Skimmed only**:
  - `packages/infra/bin/digitize.ts`, `packages/infra/test/` (test names and fixture), `packages/infra/cdk.json`, `package.json`, `tsconfig.json`, `vitest.config.ts`
  - `packages/backend/` (file list, `scripts/emulator-setup.mjs`, the claim check in `src/handlers/api.ts`)
  - `README.md`, root `package.json`, `.gitignore`, selected version entries in `package-lock.json`
  - `docs/` (not opened)
- **Left out**:
  - `node_modules/` (root and per package)
  - `packages/frontend/dist/`
  - `packages/infra/cdk.out/`
  - `packages/frontend/*.tsbuildinfo`

### Packages Found
- `@digitize/frontend` - SPA - TypeScript/React - staff (provider) web app
- `@digitize/backend` - two Lambda handlers - TypeScript - staff API and public download link
- `@digitize/infra` - CDK app (single stack `digitize-stack`) - TypeScript - AWS resources and SPA deployment

### Build System
- **Type**: npm workspaces (Node >= 22.12); Vite for the SPA; CDK for infra
- **Config Files**: root `package.json`, per-package `package.json` and `tsconfig*.json`, `packages/frontend/vite.config.ts`, `packages/infra/cdk.json`
- **Build Dependencies**: infra bundles `packages/backend/src/handlers` (`lib/api.ts`) and uploads `packages/frontend/dist` (`lib/web.ts`), so the SPA must be built before synth

### APIs Discovered
- HTTP API (API Gateway v2) - `packages/infra/lib/api.ts` - 9 `/api/*` routes behind a Cognito JWT authorizer, plus public `GET /d/{token}`
- SPA client - `packages/frontend/src/lib/api.ts` - 9 methods, bearer **access token**
- Cognito hosted domain - `/logout` called from `components/Layout.tsx`; authorize and token endpoints via `oidc-client-ts`
- Runtime config - `GET /config.json` (`region`, `userPoolId`, `clientId`, `cognitoDomain`, `apiUrl`), written by `DigitizeWebDeployment`

#### SPA routes (`src/App.tsx`)
| Path | Element |
|---|---|
| `/` | `RequireAuth` > `Layout` > `CustomersPage` (the customer list) |
| `/customers/:customerId` | `RequireAuth` > `Layout` > `CustomerDetailPage` |
| `/requests/:requestId` | `RequireAuth` > `Layout` > `RequestDetailPage` |
| `*` | redirect to `/` |

There is no public route and no `/customers` list route.

#### Auth and hosting configuration
- `src/main.tsx:21-38`: code flow (PKCE), `redirect_uri` and `post_logout_redirect_uri` = `${origin}/`, `automaticSilentRenew: false`, user and state stores in `sessionStorage`. `onSigninCallback` strips the query with `history.replaceState` and keeps the pathname.
- `src/components/RequireAuth.tsx`: calls `signinRedirect()` whenever not loading, not authenticated, no error and no navigator active. On `auth.error` it shows "Sign-in failed" with a retry button.
- `lib/auth.ts:66-77`: public client, authorization code grant, scopes openid/email/profile, access and ID token 1 hour, refresh token 1 day, self sign-up off.
- `lib/digitize-stack.ts:43-46`: the only callback and logout URL is `${web.url}/` (CloudFront). No localhost URL.
- `lib/web.ts`: private S3 origin with OAC, `defaultRootObject: index.html`, 403/404 return `/index.html` with 200, `CACHING_OPTIMIZED`, AWS managed `SECURITY_HEADERS` policy. The stack defines no Content-Security-Policy.
- `lib/api.ts`: CORS allows only the CloudFront origin.

### Frameworks & Libraries
Versions are the locked ones from `package-lock.json`.
- react / react-dom - 19.3.1 - UI
- react-router-dom - 7.18.8 - routing (`BrowserRouter`)
- react-oidc-context - 3.3.1, oidc-client-ts - 3.5.0 - Cognito sign-in
- tailwindcss - 4.3.5 - styling (`src/index.css` `@theme` tokens, light theme only)
- Radix dialog/select/slot, class-variance-authority, lucide-react - shadcn-style components in `components/ui/`
- vite - 6.4.6, typescript - 5.9.3
- aws-cdk-lib - 2.279.0, constructs - 10.8.1

### Test Coverage
- **Test Directories**: `packages/frontend/src/__tests__/` (`StatusBadge.test.tsx`, `utils.test.ts`), `packages/infra/test/stack.test.ts`, `packages/backend/src/__tests__/` (9 files)
- **Test Frameworks**: Vitest 2.1.9; jsdom, Testing Library and user-event for the frontend
- **Coverage Config**: absent
- No test covers routing, `RequireAuth`, `Layout` sign-out, the API client or any page. No infra test name or search hit covers callback URLs, token validity or response headers.

### Code Quality Indicators
- **Linting**: no ESLint or Prettier config found; TypeScript `strict` is on
- **CI/CD**: none found (no `.github/`); deploy is `npm run deploy:dev|prod`
- **Documentation**: root `README.md` is detailed; short doc comments on most modules
- **Conventions**: `data-testid` on interactive elements and states, `@/` import alias, named exports for components and pages (default export only for `App`), pages use a `loading | error | loaded` state union

### Technical Debt Signals
- `packages/frontend/package.json` `typecheck` runs `tsc --noEmit` against `tsconfig.json`, which has `files: []` and only references, so by TypeScript semantics it checks no source. `build` (`tsc -b`) does check it.
- No central handling of 401 responses; each page renders the error message itself.
- Duplicated `errorMessage` / `msg` helpers in the three pages.
- No TODO/FIXME/HACK or eslint suppressions in `packages/frontend/src` or `packages/infra/lib`.
- `lib/data.ts`, `lib/storage.ts` use `RemovalPolicy.DESTROY` (documented proof-of-concept setting).

## Handoff Summary
- **Intent-relevant finding**:
  - Nothing in the SPA reacts to token expiry. `automaticSilentRenew` is off (`src/main.tsx:30`) and no code subscribes to expiry events or compares `expires_at`. `useApi` sends whatever `auth.user?.access_token` holds (`src/lib/api.ts:46,107`); it only rejects a missing token. A non-OK response, including the authorizer's 401, becomes an `ApiError` (`src/lib/api.ts:66-76`) shown inline by the page.
  - `RequireAuth` (`src/components/RequireAuth.tsx:9-18`) sends every signed-out visitor to Cognito automatically, and all three routes use it. A public home page needs a route outside this guard, and the guard's signed-out behaviour has to change to "go to home".
  - Sign-in returns to `/` (`src/main.tsx:26`, `infra/lib/digitize-stack.ts:44-45`), and `/` is the customer list today. If the home page takes `/`, it must handle the `?code&state` callback and send authenticated users to the list; the list links (`components/Layout.tsx:29`, `pages/CustomerDetailPage.tsx:75`, the `*` route) all point to `/`. Keeping the callback on `/` needs no Cognito URL change.
  - The graphic can be inline SVG or a Vite asset: there is no CSP, no image asset and no `public/` directory in the tracked tree.
- **Risks / follow-up**:
  - Library behaviour, from general knowledge and **not verified** (`node_modules` was not opened): `isAuthenticated` is recalculated on auth state changes, not by a timer in React, so expiry probably needs an explicit subscription (`auth.events.addAccessTokenExpired`) and/or a 401 or `expires_at` check. A tab that was asleep or a reload with an expired stored user must also end on home.
  - Cognito behaviour, **not verified**: the hosted sign-in session cookie lasts about 1 hour and is separate from the tokens. Clicking Login shortly after expiry may sign the user back in without a password. Clearing only the local user differs from calling `/logout`; the requirement should say which one expiry does. "No change to how sign-in works" is stated in the intent.
  - A refresh token (1 day) is probably stored in `sessionStorage` by the code flow although nothing uses it (not verified). Removing the local user on expiry would discard it.
  - `signOut` calls `removeUser()` before navigating to `/logout` (`components/Layout.tsx:20-22`). The guard can then call `signinRedirect()` and compete with the logout navigation. Changing the guard affects this path, and `logout_uri=/` will land on the new home page.
  - Deep links are not restored after sign-in today (no return path is saved), which matches "land on the customer list".
  - An upload in progress uses a pre-signed S3 URL, but `completeUpload` (`components/ItemUpload.tsx`) needs a valid token. An expiry redirect during a long upload would leave the item without its completion call.
  - Local `vite` sign-in has no registered localhost callback URL, so end-to-end checking of sign-in needs a deployed environment.
  - No existing tests protect auth or routing.
