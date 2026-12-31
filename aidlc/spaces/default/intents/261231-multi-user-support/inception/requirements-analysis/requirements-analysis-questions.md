# Requirements Analysis Questions: Multi-user support

## Q1. [Product owner] Should password reset by email be switched off?

You left password reset by email out of this first version, but the app currently allows it. This decides whether a provider who forgets their password can recover it alone.

A. Switch it off; I reset forgotten passwords for providers
B. Leave it on, since it already works and costs nothing to keep
C. Not yet defined
X. Other (please specify)

[Answer]:B

## Q2. [Product owner] Which email address should get a provider's download notices?

Today one address set up for the whole app gets a notice the first time a customer downloads a file. You want each notice to go to the provider who owns the job.

A. The email address the provider signs in with
B. A separate business email address for each provider, which I set when I create the account
C. Not yet defined
X. Other (please specify)

[Answer]:A

## Q3. [Product owner] Is there real data in the app today that must not be lost?

Your existing data is to move to your account. Some changes could erase stored data or logins if done carelessly, so this decides how cautious the move has to be.

A. Yes, real customers, files or download links that must all keep working
B. Yes, customer and job records matter, but download links already sent may stop working
C. No, only test data; losing it would be acceptable
D. Not yet defined
X. Other (please specify)

[Answer]:C

## Consolidated Summary Confirmation

- Password reset by email stays switched on, since it already works. Nothing new is built for it.
- Download notices go to the email address the owning provider signs in with.
- The data in the app today is not migrated to the new data model. It may be discarded or left unused.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct

## Q4. [Product owner] Must the existing data survive the change?

Raised by your change request at the approval step: whether the records already in the app must be kept when they are moved to your account.

X. Other (please specify)

[Answer]: X. losing the existing data is acceptable

## Q5. [Product owner] Should the existing data be migrated at all?

Raised by your second change request at the approval step.

X. Other (please specify)

[Answer]: X. don't worry about existing data.  No need to migrate the existing data to the new data model.

