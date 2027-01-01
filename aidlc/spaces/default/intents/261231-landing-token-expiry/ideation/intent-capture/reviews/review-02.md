## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-31T21:15:47Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261231-landing-token-expiry/ideation/intent-capture/intent-statement.md > Problem Statement | The request is for a feature and a fix, but the statement never says what goes wrong today when the token expires. The project's docs/digitize-frontend.md says API calls fail with `401 Unauthorized` until the user signs out and back in, or reloads and signs in again. Without this, the fix half has no stated problem to verify against. | Confirm with the requester what they see today on expiry, and add it to the Problem Statement as a confirmed answer. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261231-landing-token-expiry/ideation/intent-capture/intent-statement.md > Success Metrics, second item | "When the token expires, the user lands back on the home page" does not say when this happens: at the moment of expiry, even on an idle screen, or on the user's next action or reload. The two behave differently for a provider who is part way through a form or an upload, and QA cannot tell which one passes. | Decide which moment triggers the return to the home page, and whether losing unsaved work at that point is acceptable. This can be settled here or in requirements. | Unresolved |
| R-03 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/ideation/intent-capture/intent-statement.md > Success Metrics | Nothing says what a signed-in provider sees when opening the home page address, or where sign-out should end up. | Settle in requirements: a signed-in provider sees the home page or goes straight into the app, and sign-out ends on the home page or the sign-in screen. | Unresolved |
| R-04 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/ideation/intent-capture/intent-statement.md > Success Metrics, third item | "Looks good on a phone screen" has no pass or fail test. | In requirements, name a screen width and the condition, for example no sideways scrolling at 375 px with the service name, graphic and Login button readable. | Unresolved |

> R-01 Reviewer note: The Problem Statement now says the user stays on the same page and later requests fail.

> R-02 Reviewer note: The second Success Metrics item now describes today's behaviour, but the expiry metric still does not say whether the user is sent home at the moment of expiry or on the next action or reload, or whether losing unsaved work is acceptable. Settle this here or in requirements.

> R-03 Reviewer note: Where a user goes after signing in is now stated (the customer list page). What a signed-in user sees at the home page address, and where sign-out ends up, are still open. Settle in requirements.

> R-04 Reviewer note: "Looks good on a phone screen" still has no screen width or pass condition. Settle in requirements.

### Summary

Ready to move to requirements. The main point to weigh before approving is when the return to the home page should happen on token expiry, because the answer changes what gets built and what a user may lose.
