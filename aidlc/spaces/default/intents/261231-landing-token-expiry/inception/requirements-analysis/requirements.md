# Requirements: Home Page and Expired Sign-in

Inputs: the intent statement (`intent-statement.md`), the request document `docs/digitize-issue-fix-expire-token-issue-and landing-page.md`, the answers in `requirements-analysis-questions.md`, and the code knowledge base (`business-overview.md`, `architecture.md`, `code-structure.md`).

## Intent Analysis

Give providers a home page to start from, and stop an expired sign-in from leaving them on a page where every action fails. Request type: one enhancement and one bug fix. Scope: the web app (`packages/frontend`). Complexity: simple.

## Functional Requirements

### FR1 Home page

- FR1.1 A signed-out visitor at the home page address (`/`) sees the home page and is not sent to the sign-in screen automatically.
- FR1.2 The home page shows the service name "digitize systems".
- FR1.3 The home page shows a graphic of legacy media (at least VHS, MiniDV, DVD and CD) being converted to digital files. The graphic has a text alternative.

### FR2 Sign-in and sign-out

- FR2.1 The home page shows a Login button to signed-out visitors. Clicking it opens the existing hosted sign-in screen.
- FR2.2 After signing in, the provider is on their customer list.
- FR2.3 A signed-in provider who opens `/` goes straight to the customer list.
- FR2.4 A signed-out visitor who opens a customer or request page is sent to the home page.
- FR2.5 Signing out ends on the home page.
- FR2.6 A failed sign-in returns to `/`, where the home page shows an error. "Try again" opens the hosted sign-in screen.

### FR3 Expired sign-in

- FR3.1 When sign-in has expired, the next action that needs the server sends the provider to the home page. This covers an expired token detected before the call, a 401 reply, and loading a page in a reloaded tab. An idle screen stays as it is until such an action.
- FR3.2 Expiry clears the app's session and also signs out of the hosted sign-in, so the next Login asks for the password.
- FR3.3 After an expiry redirect, the home page shows "Your sign-in expired. Your last action was not saved." The message does not appear after a normal sign-out or a first visit.

## Non-Functional Requirements

- NFR1 At 375 px width the home page has no sideways scrolling, and the name, graphic and Login button are readable and usable.
- NFR2 Expiry handling and the home page add no new token storage: tokens stay in `sessionStorage`, and no protected data is shown to a signed-out visitor.
- NFR3 The Login button is reachable and usable by keyboard.

## Acceptance Criteria

| Requirement | Given / When / Then |
|-------------|---------------------|
| FR1.1, FR2.1 | Given I am signed out, when I open `/`, then I see "digitize systems", the graphic and a Login button, and no redirect happens |
| FR2.2, FR2.3 | Given I am signed in, when I open `/`, then I see my customer list |
| FR3.1, FR3.2 | Given my sign-in has expired, when I load or save anything, then I end up on the home page signed out, and Login asks for my password |
| FR2.5 | Given I am signed in, when I sign out, then I end up on the home page |
| FR2.4 | Given I am signed out, when I open a customer or request page, then I see the home page and no customer data |
| FR2.6 | Given my sign-in failed, when I am returned to `/`, then I see an error and "Try again" opens the hosted sign-in screen |
| FR3.3 | Given my sign-in expired during an action, when I land on the home page, then I see the expiry message; after a normal sign-out I do not |

## Constraints

- The hosted sign-in screen and Cognito settings for how sign-in works do not change.
- The only registered callback and sign-out address is `<web address>/`, so sign-in cannot be tested end to end from a local development server.

## Assumptions

- The backend already rejects expired tokens with 401, so no backend change is needed (from `architecture.md`; not run).

## Out of Scope

- Self-service sign-up and changes to the sign-in screen.
- Silently renewing the token.
- Pricing, contact form or other marketing pages.
- Redirecting an idle screen at the moment of expiry.
- Returning to the page you were on after signing in again.
- Resuming an upload interrupted by expiry. The provider uploads the file again.

## Open Questions

None.
