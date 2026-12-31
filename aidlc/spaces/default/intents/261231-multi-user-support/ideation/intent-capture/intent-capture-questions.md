# Intent Capture Questions: Multi-user support

## Sources

- [desc] Initial description: "implment the feature in the document docs/digitize-multi-user-support.md."
- [scope] Workflow-selected scope: `poc`.

## Q1. [Product owner] Who are the users?

Your document says the app should serve multiple users who digitize VHS, MiniDV, DVD and CD, that they log in, and that each manages their own set of customers. Which best describes those users? This decides who may see whose customers.

A. Separate businesses or independent providers, each with private customers
B. Staff of one business, each with their own customer list
C. Separate businesses, each of which may have several staff sharing customers
D. Not yet defined
X. Other (please specify)

[Answer]:A

## Q2. [Product owner] What does success look like?

What would show you that this proof of concept works?

A. Two or more users can log in, and each sees only their own customers
B. A, and the data already in the app moves to one user's account
C. B, and another provider uses it for real work
D. Not yet defined
X. Other (please specify)

[Answer]:A

## Q3. [Product owner] Why now?

What prompted this change?

A. Other providers want to use the app
B. You plan to offer the app to providers as a service or product
C. You are bringing on staff or partners
D. Not identified
X. Other (please specify)

[Answer]:B

## Q4. [Product owner] Who else has a say?

Who decides what goes in, and does anyone need updates?

A. Only me; no one else and no reporting
B. I decide, with feedback from other providers
C. Someone else decides or must approve
D. Not identified
X. Other (please specify)

[Answer]:A

## Q5. [Product owner] What should this first version leave out? (select all that apply)

A. People signing up on their own (accounts are created for them)
B. Password reset by email
C. Sign-in with Google or another outside account
D. An admin screen for managing users
E. None of these; include them all
X. Other (please specify)

[Answer]:A

## Q6. [Product owner] Should the items you did not tick in Q5 be built?

In Q5 you ticked only "people signing up on their own" as left out. That leaves open whether password reset by email, sign-in with Google or another outside account, and an admin screen for managing users are part of this first version. Each one adds work to a proof of concept.

A. No, leave all three out too; accounts are set up for people without a screen
B. Build only the admin screen, so I can create accounts in the app
C. Build all three
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Users are separate businesses or independent providers, each with private customers.
- The proof of concept works when two or more users can log in and each sees only their own customers.
- Why now: you plan to offer the app to providers as a service or product.
- Only you decide what goes in; no one else and no reporting.
- Left out of this first version: people signing up on their own, password reset by email, sign-in with Google or another outside account, and an admin screen for managing users. Accounts are set up for people without a screen.
- A provider can't see or change anything of another provider's.
- Download notices go to the owning provider.
- Existing data moves to your account.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Q7. [Product owner] How far does separation go, and what happens to existing data?

Raised by your change request at the approval step: what one provider may see or change of another's, who gets download notices, and what happens to the data already in the app.

X. Other (please specify)

[Answer]: X. A provider can't see or change anything of another provider's, download notices go to the owning provider, and existing data moves to my account.
