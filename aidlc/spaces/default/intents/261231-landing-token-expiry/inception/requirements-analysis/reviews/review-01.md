## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2027-01-01T19:17:51Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261231-landing-token-expiry/inception/requirements-analysis/requirements.md > FR3.1 | Nothing says whether the provider is told why they landed on the home page. If sign-in expires while they save a form or finish an upload, they are moved away, what they typed is lost, and no message says the save did not happen. An upload can reach 100% and then fail at the final confirm step. Out of Scope says to upload again, but the provider may not know they need to. | Decide whether the home page shows a notice such as "Your sign-in expired. Your last action was not saved." State it as a requirement with a pass/fail criterion, or list it under Out of Scope. | New |
| R-02 | Major | aidlc/spaces/default/intents/261231-landing-token-expiry/inception/requirements-analysis/requirements.md > FR2.4, FR2.6 and Acceptance Criteria | FR2.4 and FR2.6 have no acceptance criteria. FR2.6 also does not say where the error appears, what "try again" does, or whether the signed-out visitor still sees the home page. Today's error screen is part of the signed-in page guard, which signed-out visitors will no longer reach from `/`. | Add Given/When/Then rows for FR2.4 and FR2.6. For FR2.6, state that a failed sign-in returns to `/`, shows the error there, and that the retry control opens the hosted sign-in screen (or state the behaviour you want instead). | New |
| R-03 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/inception/requirements-analysis/requirements.md > FR3.2 | The password prompt is only assured when the app detects the expiry. If the provider closes the tab first, the app's session is gone but the hosted sign-in session may still be live, so Login could let them in without a password. This matters on a shared computer. The hosted session's behaviour has not been verified. | Say that FR3.2 applies only to expiry detected in an open or reloaded tab, and record the closed-tab case as accepted, or add a requirement for it. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/inception/requirements-analysis/requirements.md > FR3.1 and NFR2 | An idle screen keeps showing customer details after sign-in expires. NFR2 says no protected data is shown to a signed-out visitor, so a tester could fail the idle screen against NFR2. | Add to NFR2 that it does not cover a screen already open when sign-in expires, until the next server action. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261231-landing-token-expiry/inception/requirements-analysis/requirements.md > Acceptance Criteria (FR3) and Constraints | Sign-in lasts 1 hour and cannot be tested end to end from a local server, and the document does not say how FR3 will be accepted. | State the check: for example, automated tests with an expired or rejected token, plus one manual run on the deployed site after an hour. | New |

### Summary

Engineering can start from these requirements, and all FR and NFR IDs match traceability.json. Before approving, decide whether providers are told their sign-in expired and their last action was not saved, and add criteria for the failed-sign-in and protected-page cases.
