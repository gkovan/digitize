## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2027-01-01T19:29:14Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | packages/frontend/src/__tests__/home-and-session.test.tsx > describe "leaving the app" | The main expiry path (expiry during an action, then the message on the home page) depends on `isLeaving()` keeping the route guards in the waiting state after the local user is cleared. Otherwise the home page mounts early and erases the message flag. No test exercises this: `useAuth` returns a fixed value, so the mocked `removeUser` never turns the visitor into a signed-out one. In the one test that checks the waiting screen, the expired stored user already causes the wait. Removing the `isLeaving()` check would therefore not be caught. The code is correct as written. | Add a test that starts signed in, has `removeUser` switch the mocked auth state to signed out and re-render, then triggers expiry or a 401. Assert that the waiting screen stays and the expiry flag is still set. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/construction/code-generation/traceability.json > coverage NFR1 | NFR1 (at 375 px no sideways scrolling; name, graphic and Login readable and usable) is marked OK, but nothing has checked it. The code summary says no browser check was done and jsdom does no layout. The markup (`w-full max-w-[360px]` graphic, `px-4` column) looks suitable. | Open the home page in a browser at 375 px width, with and without the expiry message and sign-in error, before relying on NFR1 as met. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npm test --workspace @digitize/frontend -- src/__tests__/home-and-session.test.tsx` | PASS: 1 file, 11 tests | Matches the 11 new tests in the code summary. |
| `npm test --workspace @digitize/frontend` | PASS: 3 files, 15 tests | Matches the 15 passed in the code summary. The existing tests remain green. No coverage floor applies. |
| Build and type check | Not run in this review | The code summary reports a pass with a chunk size warning. That result is not confirmed here. |

### Summary

The sign-out and expiry flows meet the requirements as far as the source and the installed `react-oidc-context` and `oidc-client-ts` code show, and I found no blocking defect. Before approving, weigh the untested guard behaviour behind the expiry message and the unchecked 375 px layout. End-to-end sign-in, sign-out and expiry against Cognito have not been run, as the code summary states.
