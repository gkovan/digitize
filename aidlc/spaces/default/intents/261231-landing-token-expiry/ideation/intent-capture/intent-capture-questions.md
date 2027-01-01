# Intent Capture Questions

## Sources

- [desc] Initial description: "implement the feature and fix as described in file docs/digitize-issue-fix-expire-token-issue-and landing-page.md."
- [scope] Workflow-selected scope: `poc`.

## Q1. [Product] Is this what the work should deliver?

Your document asks for the points below. Today the app sends a signed-out visitor straight to the sign-in screen, with no home page, so this also describes why the change is needed.

- A simple home page is the first thing a visitor sees in the web app.
- The page shows the service name "digitize systems" and a graphic of legacy media (VHS, MiniDV, DVD, CD and so on) being converted to digital.
- A signed-out visitor sees a Login button. The person signing in is the provider who holds the account.
- When the sign-in token expires, the app returns the user to the home page.

A. All correct
B. Some need changing (say which and how)
X. Other (please specify)

[Answer]:A

## Q2. [Product] How will you know this works?

A. A signed-out visitor sees the home page, can sign in from it, and lands back on it when the token expires
B. The above, and the home page also looks good on a phone screen
C. The above, and a signed-in user is returned to the page they were on after signing in again
D. Not yet defined
X. Other (please specify)

[Answer]:B

## Q3. [Product] What should this first version leave out?

A. Self-service sign-up and any change to how sign-in itself works (keep the current hosted sign-in screen)
B. Silently renewing the token so the user stays signed in
C. Extra marketing content (pricing, contact form, more pages)
D. All of A, B and C
E. None
X. Other (please specify)

[Answer]:D

## Q4. [Product] Who decides scope for this work, and who else cares about it?

A. You decide. Your providers (account holders) are the users who care. No reporting needed
B. You decide, with input from other people (say who)
C. Someone else decides (say who)
D. Not identified
X. Other (please specify)

[Answer]:A

## Consolidated Summary Confirmation

- A home page is the first thing a visitor sees, showing "digitize systems" and a graphic of legacy media being converted to digital.
- A signed-out visitor sees a Login button; the person signing in is the provider who holds the account.
- When the sign-in token expires, the app returns the user to the home page.
- Success: a signed-out visitor sees the home page, signs in from it, lands back on it when the token expires, and the page looks good on a phone screen.
- Left out of this version: self-service sign-up and changes to the sign-in screen, silent token renewal, and extra marketing content.
- You decide scope; your providers are the users who care; no reporting needed.
- Today, when the token expires, the user stays on the same page and later requests fail.
- A signed-in user who signs in goes to their customer list page.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Q5. [Product] What happens today when the token expires?

X. Other (please specify)

[Answer]: X. "currently when token is expired, the user stays on the same page and subsequent requests fail."

## Q6. [Product] Where does a signed-in user go after signing in?

X. Other (please specify)

[Answer]: X. "when a signed in user signs in, they go to their customer list page."
