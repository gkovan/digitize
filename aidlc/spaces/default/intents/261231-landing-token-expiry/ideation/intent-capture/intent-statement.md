# Intent Statement

## Problem Statement

- The web app has no home page: today it sends a signed-out visitor straight to the sign-in screen. [Q1]
- Today, when the token expires, the user stays on the same page and later requests fail. [Q5]
- The app needs a simple home page, a Login button for signed-out visitors, and a return to that home page when the sign-in token expires. [Q1]

## Target Customer

- The provider who holds the account and signs in to the app. [Q1]

## Success Metrics

- A signed-out visitor sees the home page and can sign in from it. [Q2]
- A signed-in user who signs in goes to their customer list page. [Q6]
- When the token expires, the user lands back on the home page. [Q2]
- The home page looks good on a phone screen. [Q2]

## Initiative Trigger

- The app currently sends signed-out visitors straight to the sign-in screen with no home page. [Q1]
- An expired token leaves the user on a page where requests fail. [Q5]

## Initial Scope Signal

- Workflow-selected scope: `poc` (workflow-selected). [scope]
- The home page shows the service name "digitize systems" and a graphic of legacy media (VHS, MiniDV, DVD, CD and so on) being converted to digital. [Q1]
- Not in this version: self-service sign-up and any change to how sign-in works. [Q3]
- Not in this version: silent token renewal. [Q3]
- Not in this version: extra marketing content such as pricing, a contact form or more pages. [Q3]

## Assumptions & Open Questions

None.
