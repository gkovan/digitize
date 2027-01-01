# Code Generation Plan: Home Page and Expired Sign-in

## Summary

- Builds: a public home page with Login, and a redirect there when sign-in expires
- Touches: packages/frontend/src (App, RequireAuth, Layout, lib/api, new lib/session, new HomePage and graphic)
- Tests: about 11 frontend unit tests in one new file

## Design

- `/` renders the home page when signed out and the customer list when signed in. The sign-in callback address stays `<origin>/`, so Cognito settings do not change.
- `lib/session.ts` owns leaving the app: sign-out and expiry both clear the local user and go to Cognito `/logout`. Expiry first stores a one-time flag in `sessionStorage` that the home page reads to show the message. While leaving, route guards show a waiting state so the message is not consumed early.
- Expiry is detected before an API call, on a 401 reply, and once after page load when the stored user is already expired. No timer is used, so an idle screen stays as it is.

## Steps

- [x] Step 1: Verify the existing test runner and record the baseline (`npm test --workspace @digitize/frontend`).
- [x] Step 2: Add `src/lib/session.ts` (leave, sign-out, expire, one-time expiry flag). (FR2.5, FR3.2, FR3.3, NFR2)
- [x] Step 3: Update `src/lib/api.ts` to expire on an expired token or a 401 reply. (FR3.1)
- [x] Step 4: Add `src/components/MediaGraphic.tsx` (inline SVG of VHS, MiniDV, DVD, CD turning into digital files, with a text alternative) and `src/pages/HomePage.tsx` (name, graphic, Login button, expiry message, sign-in error with Try again). (FR1.1, FR1.2, FR1.3, FR2.1, FR2.6, FR3.3, NFR1, NFR3)
- [x] Step 5: Update `src/App.tsx` and `src/components/RequireAuth.tsx`: `/` picks home page or customer list, protected pages send signed-out visitors to `/`, and an expired stored user is expired once after load. (FR1.1, FR2.2, FR2.3, FR2.4, FR3.1)
- [x] Step 6: Update `src/components/Layout.tsx` to sign out through `lib/session.ts`. (FR2.5)
- [x] Step 7: Add `src/__tests__/home-and-session.test.tsx` and run the tests and the build.
- [x] Step 8: No build configuration or document changes. Record results in the code summary and traceability.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "poc",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:b5e4d65f5800aa1399d2f9bd6bc2f805885840bf8f9faf9397d3fe5807088af1",
  "contract_sha256": "sha256:db464c3ba9d9d91b12bad902bab117a688bd6f9f9ca4d69ca7e8e7dba450b71d"
}
```
