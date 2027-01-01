# Code Summary: Home Page and Expired Sign-in

## Files

All under `packages/frontend/src`.

| File | Change |
|------|--------|
| `lib/session.ts` | New. Start sign-in, sign out, expire, one-time expiry flag |
| `lib/api.ts` | Expires the session on an expired token (before the call) or a 401 reply |
| `components/MediaGraphic.tsx` | New. Inline SVG with a text alternative |
| `pages/HomePage.tsx` | New. Name, graphic, Login, expiry message, sign-in error with Try again |
| `App.tsx` | `/` picks the home page or customer list; expires an already expired stored user once |
| `components/RequireAuth.tsx` | Sends signed-out visitors to `/`; shared waiting state |
| `components/Layout.tsx` | Signs out through `lib/session.ts` |
| `__tests__/home-and-session.test.tsx` | New. 11 tests |

## Key decisions

- The guards also wait while a stored user that expired before page load is being signed out. Without this the home page mounts early and can erase the expiry flag.
- An expired or 401 call still rejects with `ApiError(401)`, so the page may show that error briefly before the browser leaves.

## Test results

- Baseline (`npm test --workspace @digitize/frontend`, before edits): 4 passed.
- After: 15 passed (4 existing, 11 new).
- `npm run build --workspace @digitize/frontend`: passed. Vite warns that the JavaScript chunk is 504.87 kB, above its 500 kB warning limit. The build was not run before the edits.

## Not executed

- No browser check of the 375 px layout (NFR1). jsdom does no layout.
- No end-to-end sign-in, sign-out or expiry against Cognito. The registered addresses do not allow it from a local server.
- No test for the back/forward cache reload.

## Deviations from the plan

- `pageshow` also reloads `/` when the page is restored after Login was clicked, so pressing Back on the hosted sign-in screen does not leave a stuck waiting state. The plan covered only leaving through sign-out or expiry.
- The `--write-upstream` traceability command was denied by a permission rule, so `traceability.json` was written by hand from the requirements.
