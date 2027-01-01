# Requirements Analysis Questions

## Q1. [Product] When should an expired sign-in send you to the home page?

Sign-in expires after 1 hour. Today the page stays put and actions start failing.

A. As soon as it expires, even if you are not doing anything (and on return to a sleeping or reloaded tab)
B. Only the next time you do something that needs the server
C. Like A, but if a file is uploading, wait until the upload finishes or fails. The upload may then need repeating, because the final save needs a valid sign-in
X. Other (please specify)

[Answer]:B

## Q2. [Developer] After expiry, should clicking Login ask for the password again?

The hosted sign-in screen keeps its own short session, so Login may otherwise sign you back in without a password.

A. Yes, expiry also signs out of the hosted sign-in, so the password is required
B. No, expiry only clears the app's session
X. Other (please specify)

[Answer]:A

## Q3. [Product] What should a signed-in provider see at the home page address?

In all cases signing out ends on the home page, and a signed-out visitor who opens a customer or request page is sent to the home page instead of straight to the sign-in screen.

A. Go straight to the customer list
B. The home page, with a button that opens the customer list
X. Other (please specify)

[Answer]:A

## Q4. [Product] What counts as "looks good on a phone screen"?

A. At 375 px wide: no sideways scrolling, and the name, graphic and Login button are readable and usable
[Answer]:A

## Consolidated Summary Confirmation

- An expired sign-in sends you to the home page the next time you do something that needs the server, not while the screen is idle.
- Expiry also signs out of the hosted sign-in, so Login asks for the password again.
- A signed-in provider who opens the home page address goes straight to the customer list.
- Signing out ends on the home page, and a signed-out visitor who opens a customer or request page is sent to the home page.
- On a phone, at 375 px wide there is no sideways scrolling, and the name, graphic and Login button are readable and usable.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
