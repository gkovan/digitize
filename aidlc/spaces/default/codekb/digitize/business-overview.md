# Business Overview

## Purpose

Digitize is a web app for a small business that converts VHS, MiniDV, DVD, CD and other media to digital files. It records customers and their service requests, stores one file per media item, and emails customers time-limited download links.

It is a proof of concept (`docs/DIGITIZE-HLD-from-video.md`) built for one business. Every signed-in account sees the same data.

## Actors

| Actor | Access |
|---|---|
| Staff | Signs in to the web app. Accounts are created by an administrator. |
| Customer | No account. Opens an emailed link. |
| Business mailbox | Receives a notice on each item's first download (one address, set at deploy). |

## Business transactions

| Transaction | Summary |
|---|---|
| Add customer | Name, email, phone required; mailing address optional |
| Open service request | Status starts `Received` |
| Add item | Media form factor: VHS, MiniDV, DVD, CD, Other |
| Upload file | Browser uploads straight to storage, then confirms |
| Send links | One 7-day link per item with a file; status becomes `Ready` |
| Download | First open is recorded and the business is notified; status becomes `Downloaded` when all files are downloaded |

Implementation is shown in `architecture.md` (Interaction Diagrams). There are no edit or delete operations.

## Terms

- **Service request**: one job for one customer.
- **Item**: one physical medium within a request.
- **Download link**: a random token that grants access to one item's file.

## Active intent

`multi-user-support` turns the single business into many independent providers with private data (`docs/digitize-multi-user-support.md`). The gaps in the current code are listed in `code-quality-assessment.md`.
