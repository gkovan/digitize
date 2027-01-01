# Business Overview

## Purpose

Digitize is a web app for providers who convert VHS, MiniDV, DVD, CD and other media to digital files. It records customers and their service requests, stores one file per media item, and emails customers time-limited download links.

It started as a proof of concept for one business (`docs/DIGITIZE-HLD-from-video.md`). The multi-user change has since given each provider account its own customers (`docs/digitize-multi-user-support.md`; backend skimmed, not deeply analyzed).

## Actors

| Actor | Access |
|---|---|
| Staff (provider) | Signs in to the web app. Accounts are created by an administrator. |
| Customer | No account. Opens an emailed link. |
| Provider mailbox | The owning provider's sign-in email receives a notice on each item's first download. |

## Business transactions

| Transaction | Summary |
|---|---|
| Add customer | Name, email, phone required; mailing address optional |
| Open service request | Status starts `Received` |
| Add item | Media form factor: VHS, MiniDV, DVD, CD, Other |
| Upload file | Browser uploads straight to storage, then confirms |
| Send links | One 7-day link per item with a file; status becomes `Ready` |
| Download | First open is recorded and the provider is notified; status becomes `Downloaded` when all files are downloaded |
| Sign in and out | Staff sign in on Cognito's hosted page and land on the customer list |

Implementation is shown in `architecture.md` (Interaction Diagrams). There are no edit or delete operations.

## Terms

- **Service request**: one job for one customer.
- **Item**: one physical medium within a request.
- **Download link**: a random token that grants access to one item's file.

## Active intent

`landing-token-expiry`: add a public home page and handle an expired sign-in token (`docs/digitize-issue-fix-expire-token-issue-and landing-page.md`, not opened by this scan). Today the app has no public page and does not react to token expiry. See `architecture.md` (Web App Routing and Session).
