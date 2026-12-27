<!-- Transcribed from video of DIGITIZE-HLD.md preview, 2026-12-25. Passages marked [cut off in video] ran past the right edge of the camera frame and could not be read. -->

---
title: Digitize media service high-level design
subtitle: A web app that tracks media digitization requests and emails customers download links
kind: hld
version: 0.1
status: In review
owner: Business owner
prepared_by: Digitize project team
audience: The business owner, who approves the move to customer use, and the technical reviewer, who checks the design
classification: Internal
notice: confidential
disclaimer: false
stakeholders:
  - Business owner | Approver | Pending
  - Technical reviewer | Reviewer | Pending
date: 2026-12-25
---

# Digitize media service high-level design

The Digitize app lets a small media digitization business track service requests and send customers their digitized files; the business owner owns it.

## Document history

| Version | Date | Author | Change |
|---|---|---|---|
| 0.1 | 2026-12-25 | Digitize project team | First draft for review, after the proof of concept was deployed and tested |

## 1. Introduction

This design asks the business owner to approve the move into customer use. The proof of concept works end to end for verified test addresses. Real customers need Amazon [cut off in video]

### 1.1 Goals and success metrics

Targets for the first three real requests: every link email delivered, every first open recorded, and the business notified (targets, checked by the business owner).

### 1.2 Scope, out of scope and assumptions

In scope: The one stack, a domain sender for email (step 1) and the changes for customer use. Out of scope (not planned): A customer portal, record edits, a custom [cut off in video]

### 1.3 Requirements

The business owner confirmed these. Staff sign in, record customers, requests and items, and upload one file per item (FR1 to FR4, Section 4.1). Links last 7 days; the fir[st cut off in video] with no stored secrets (Section 5).

These are targets for customer use; none was measured.

| ID | Requirement | Target | Section |
|---|---|---|---|
| NFR1 | Criticality | Low: staff can hand files over (target) | 6 |
| NFR2 | Availability (%) | 99 during business hours (target) | 6 |
| NFR3 | RTO | 1 working day (target) | 6 |
| NFR4 | RPO | 24 hours, records only (target) | 6 |
| NFR5 | Peak throughput (TPS) | Under 1 (estimate); stage throttle 20 (threshold) | 6 |
| NFR6 | P99 latency | 3 seconds per page or link open (target) | 4.1 |
| NFR7 | Monthly cost ceiling | USD 100 a month (target) | 8 |

Table: Non-functional requirements

## 2. Architecture

Figure 1 shows the one stack; Amazon Simple Storage Service (Amazon S3) holds the web app and files.

Staff load the app from Amazon CloudFront and call one Amazon API Gateway HTTP API, signed in with Amazon Cognito. Two AWS Lambda functions keep records in Amazon [cut off in video]

## 3. Options considered

The question is how customers get their files, judged on FR5, FR6 and no stored keys.

**Option A, app links with tracking, is the built design:** each open checks the link, records the first download and redirects to a 15-minute pre-signed S3 URL.

**Option B, pre-signed S3 links in the email:** staff email the URLs. A 7-day URL needs IAM user keys ([presigned URLs]), and nothing records a download.

| Criterion | Option A: app links with tracking | Option B: pre-signed S3 links |
|---|---|---|
| FR6 tracking and notice | First open recorded, business emailed | None |
| No stored keys | Function role only | Needs an IAM user's access keys |

Table: Comparison of the options

**Recommendation.** Keep Option A, a two-way door: it meets every requirement and adds under USD 1 a month of request charges (estimate, Section 8). Its con: an email scanner th[at cut off in video]

## 4. How the design works

Staff use the web app; customers only open links.

### 4.1 Staff path

- load app, origin: staff sign in with [PKCE]; CloudFront reads the web bucket through [origin access control].
- API calls, verify token, invoke, store: a [JWT authorizer] checks the token; the function writes to DynamoDB.
- upload: the browser sends each file to S3 with a 15-minute pre-signed PUT.
- send, email: Send links stores a 256-bit token and emails one link per file.

### 4.2 Download-link path

Figure 2 shows each open of a link:

- get link, item, error page: an unknown or expired link gets a page, no S3 URL.
- record open, business notice, update status: the first open sets the time, emails the business once and may set Downloaded.
- redirect to S3 link, get file: a fresh 15-minute GET.

### 4.3 Data flow and retention

Tables keep 35 days of [point-in-time recovery]; files never expire, so storage grows each month. All data resources use the [AWS Cloud Development Kit (AWS CDK)] removal policy DESTROY [cut off in video]

The retention choice (open question 2): retain the resources, expire files after 30 days and keep point-in-time recovery; or retain everything and add AWS Backup. We recommend the first [cut off in video]

### 4.4 Dependencies and integration

Amazon SES blocks customer use. In the [sandbox], sending failed with [MessageRejected] until the sender and every recipient were verified. Then SendEmail failed with AccessDeniedException [cut off in video]. [SES guide] notes sandbox limits on such policies, but not a recipient check: the cause is unconfirmed (issue I1).

## 5. Security

Managed controls protect the data and the one public route.

| Area | Design | Owner |
|---|---|---|
| Data classification | Customer contact details and recordings: confidential personal data | Business owner |
| Identity and access | No self sign-up, 12-character passwords, 1-hour tokens; a role per function | Technical reviewer |
| Data protection | [Block Public Access], S3 managed encryption, TLS; a throttled API; pre-signed URLs | Technical reviewer |
| Logging and audit | Amazon CloudWatch function logs, no expiry | Technical reviewer |

Table: Security controls

The top threats are a forwarded link, open to anyone for 7 days (accepted, risk R8), and broad table grants (step 4 in Section 11).

## 6. Reliability, quotas and limits

Recovery is a redeploy plus a table restore (NFR3, NFR4); a refused email leaves the status at Received for a resend. If SES production access is refused or late, staff hand files over [cut off in video]

| Component | Service | Quota | Soft/Hard | If exceeded |
|---|---|---|---|---|
| Email | Amazon SES | [Sandbox: 200 messages a day] | Soft | Production access (step 1) |
| Upload | Amazon S3 | [5 GB in one PUT] | Hard | Multipart upload |

Table: Quotas and limits

## 7. Operations

The stack has no alarms; step 4 adds error alarms and log retention. One CDK command deploys, and rollback redeploys the previous commit.

## 8. Cost

This estimate prices the usage below at AWS On-Demand list prices in US East (N. Virginia) (us-east-1). It is dated 2026-12-25 and is an estimate, not a quote.

Not included: free tier offers, credits, commitments such as Savings Plans, taxes and AWS Support. Free allowances built into a rate are priced at the next published rate. Services, usag[e cut off in video]

The expected cost is USD 34.78 a month (estimate), USD 417.36 a year. The other scenarios are USD 14.41 (low) and USD 95.76 (peak) a month. That is USD 0.6956 per service reques[t cut off in video]

| Service | [amounts cut off in video] |
|---|---|
| Data transfer | |
| Amazon Simple Storage Service (Amazon S3) | |
| Other services (Amazon CloudWatch, Amazon DynamoDB, Amazon CloudFront, Amazon Cognito, Amazon Simple Email Service (Amazon SES), AWS Lambda, Amazon API Gateway) | |
| Total per month | |
| Total per year (12 months) | |

Table: Monthly cost estimate by service (USD, estimate dated 2026-12-25, us-east-1, On-Demand)

The storage line assumes the 30-day file expiry of step 3 (D4); without it, storage grows by about 300 GB a month (estimate). The Price List source, the services not priced and every ra[te cut off in video]

## 9. Roles and responsibilities

| Activity or component | Business owner | Technical reviewer | Staff |
|---|---|---|---|
| SES production access and the domain sender | R, A | C | I |
| Code, stack and IAM changes | A | R | I |
| Staff accounts and daily use | R, A | I | R |

Table: Responsibility matrix (RACI)

## 10. Key decisions

Table 7 names what reversing each decision costs.

| ID | Decision | Rationale | Stakeholders | Reversible? |
|---|---|---|---|---|
| D1 | Links point to the app, not to S3 (Option A) | Tracking and notice (FR6) with no stored keys | Business owner | Yes: change the email |
| D2 | First open counts as downloaded | The spec's definition; scanners can trigger it | Business owner | Yes: a code change |
| D3 | DESTROY removal policy on all data | Unblocked a redeploy in the proof of concept | Business owner | Must reverse before custome[r use — cut off in video] |
| D4 | Retain data, 30-day file expiry, point-in-time recovery (recommended) | Bounds storage cost; keeps 35 days of record history | Business owner | Yes: change the rule |

Table: Key decisions

## 11. Implementation steps

Table 8 lists the steps into customer use, in order.

| # | Step | Owner | Date |
|---|---|---|---|
| 1 | Verify a domain sender with DomainKeys Identified Mail (DKIM); request SES production access | Business owner | TBD (owner: business owner) |
| 2 | Fix the SendEmail error (open question 1) | Technical reviewer | TBD (owner: business owner) |
| 3 | Retain the data resources; add the 30-day file expiry (D4) | Technical reviewer | TBD (owner: business owner) |
| 4 | Confirm sign-in is required; narrow grants; fix replaced-file status; add alarms, log retention | Technical reviewer | TBD (owner: business owner) |
| 5 | Run one real request end to end | Business owner | TBD (owner: business owner) |

Table: Implementation steps

## 12. Open questions

Until Table 9 is answered, the app stays a test system.

| Question | Owner | Needed by |
|---|---|---|
| 1. Why does SendEmail fail? Drop the From condition, or get production access (step 2) | Technical reviewer | TBD (owner: business owner) |
| 2. Is D4 the retention and backup choice? (step 3) | Business owner | TBD (owner: business owner) |

Table: Open questions

## 13. AWS references

The pages each claim was checked against.

- [Production access and sending limits in Amazon SES]
- [Amazon SES email sending errors]
- [Identity and access management in Amazon SES]
- [Actions, resources, and condition keys for Amazon SES v2]
- [Easy DKIM in Amazon SES]
- [Download and upload objects with presigned URLs]
- [Uploading objects]
- [Blocking public access to your Amazon S3 storage]
- [Restrict access to an Amazon S3 origin]
- [Control access to HTTP APIs with JWT authorizers]
- [Using PKCE in authorization code grants]
- [Enable point-in-time recovery in DynamoDB]
- [Resources and the AWS CDK]

## 14. Appendix

### A. RAID log

Risks, assumptions, issues and dependencies, one row each.

| Type | Item | Impact |
|---|---|---|
| Risk | R1: a stack delete deletes all files, records and staff accounts (DESTROY) | High: data loss. A table delete leaves a 35-day system backup; deleted or replaced files are never recoverable |
| Risk | R2: replacing a file keeps the old download flag | Medium: wrong status, no notice |
| Risk | R3: no silent token renewal (1-hour session) | Low: staff sign in again |
| Risk | R4: the business notice is not retried | Low: a missed notice |
| Risk | R5: email scanners can trigger a false downloaded | Medium: wrong status |
| Risk | R6: one PUT caps a file at 5 GB | Medium: long tapes fail |
| Risk | R7: broad DynamoDB grants; not every API route tested | Medium: wider blast radius |
| Risk | R8: a forwarded link opens for anyone for 7 days | Medium: a file reaches the wrong person |
| Assumption | A1: files are kept 30 days | Section 8 storage |
| Assumption | A2: Region US East (N. Virginia) | Section 8 rates |
| Assumption | A3: the deployed API refuses calls without sign-in (unchecked) | Files exposed if wrong |
| Issue | I1: SendEmail returns AccessDeniedException; root cause unconfirmed | High: no customer email |
| Dependency | SES production access approved by AWS | Blocks step 5; if refused, files go on a drive |

Table: Risks, assumptions, issues and dependencies (RAID)

### B. Do's and don'ts

These practices keep the design working after hand-off.

- Do keep data resources retained once customers use the app; don't run a stack delete on the live account.
- Do resend links when a customer's links expire; don't email S3 URLs by hand.
- Do verify the sender domain in the deploy Region; don't send from a personal address.

### C. Cost detail

Every rate below is an AWS On-Demand list price from the AWS Price List, in USD, for the expected scenario, checked on 2026-12-25 (estimate). The second table names each line's P[rice List usage type — cut off in video] counts.

Each rate comes from an AWS Price List offer file that was checked on 2026-12-25 to be the current one. Where a rate differs from a service pricing page, AWS charges the page's pri[ce — cut off in video]

Not priced, with the reason:

- [AWS Identity and Access Management (IAM)]: IAM roles and policies have no charge.
- [AWS CloudFormation]: no charge for AWS resource types in the AWS namespace.
- [further bullets cut off in video]

To share the estimate as a link, enter the same usage in the AWS Pricing Calculator and keep these numbers in the document. [sentence partly cut off in video]

| ID | Service | Rate (USD) | Expected quantity | Expected (USD) |
|---|---|---|---|---|
| L01 | Data transfer | tiered 0.09 / 0.085 / 0.07 / 0.05 per GB | 300 | 27.00 |
| L02 | Amazon Simple Storage Service (Amazon S3) | tiered 0.023 / 0.022 / 0.021 per GB-month | 300 | 6.90 |
| L03 | Amazon S3 | 0.000005 per request | 200 | 0.00 |
| L04 | Amazon S3 | 0.0000004 per request | 500 | 0.00 |
| L05 | Amazon API Gateway | tiered 0.000001 / 0.0000009 per request | 5,000 | 0.01 |
| L06 | AWS Lambda | 0.0000002 per request | 5,000 | 0.00 |
| L07 | AWS Lambda | tiered 0.0000133334 / 0.0000120001 / 0.0000106667 per GB-second | 750 | 0.01 |
| L08 | Amazon DynamoDB | 0.000000625 per write request unit | 5,000 | 0.00 |
| L09 | Amazon DynamoDB | 0.000000125 per read request unit | 25,000 | 0.00 |
| L10 | Amazon DynamoDB | 0.25 per GB-month | 1 | 0.25 |
| L11 | Amazon Simple Email Service (Amazon SES) | 0.0001 per count | 200 | 0.02 |
| L12 | Amazon CloudFront | tiered 0.085 / 0.08 / 0.06 / 0.04 / 0.03 / 0.025 / 0.02 per GB | 1 | 0.09 |
| L13 | Amazon CloudFront | 0.000001 per request | 10,000 | 0.01 |
| L14 | Amazon Cognito | 0.015 per monthly active user | 4 | 0.06 |
| L15 | Amazon CloudWatch | 0.5 per GB | 0.5 | 0.25 |
| L16 | Amazon CloudWatch | 0.03 per GB-month | 6 | 0.18 |

Table: Rates and expected usage per line (estimate, AWS Price List)

| ID | Price List usage type | SKU | Offer |
|---|---|---|---|
| L01 | `DataTransfer-Out-Bytes` | HQEH3ZWJVT46JHRG | 2026-12-16 |
| L02 | `TimedStorage-ByteHrs` | WP9ANXZGBYY9GJEA | 2026-12-14 |
| L03 | `Requests-Tier1` | E9YHNFENF4XQZBR6 | 2026-12-14 |
| L04 | `Requests-Tier2` | ZWQ6Q48CRJXX4FXE | 2026-12-14 |
| L05 | `ApiGatewayHttpRequest` | FC2TWT2UEPTBKVBX | 2026-12-10 |
| L06 | `Request-ARM` | K7BX6567RJ67A2KE | 2026-12-10 |
| L07 | `Lambda-GB-Second-ARM` | 72SBSFWPMDTH8S3J | 2026-12-10 |
| L08 | `WriteRequestUnits` | FGXVD96DKJMUASY3 | 2026-12-10 |
| L09 | `ReadRequestUnits` | 4W4ZMC46EHE8XTTZ | 2026-12-10 |
| L10 | `TimedStorage-ByteHrs` | F3E2EDSYC6ZNW7XP | 2026-12-10 |
| L11 | `Recipients` | 6M5WNQ7SQJYZPC9M | 2026-12-18 |
| L12 | `US-DataTransfer-Out-Bytes` | GV2WFGX37Q9PDSHF | 2026-12-18 |
| L13 | `US-Requests-Tier2-HTTPS` | NPFD6SEH9MXS8M4J | 2026-12-18 |
| L14 | `CognitoEssentialsMAU` | XVYWD6TWRYVQWN85 | 2026-12-11-19 [date as shown in video] |
| L15 | `DataProcessing-Bytes` | 96K55R2PV3ZZZ3AM | 2026-12-17 |
| L16 | `TimedStorage-ByteHrs` | JRHJQ2UMPUB5K73A | 2026-12-17 |

Table: Price List usage type (Region prefix left off), SKU and offer date per line

| ID | What is counted | Basis |
|---|---|---|
| L01 | GB per month out to the internet from the Region (not through CloudFront) (GB) | requests x 3 files x 2 GB, each downloaded once [cut off in video] |
| L02 | GB-month in S3 Standard (GB-month) | one month of uploads (requests x 3 files x 2 GB) kept 3[0 days — cut off in video] |
| L03 | write and list requests per month (S3 Standard) (request) | one upload per file plus web app deployments (assumption) |
| L04 | read requests per month (S3 Standard) (request) | one existence check and one or more downloads per file (assumption) |
| L05 | HTTP API requests per month (metered in 512 KB increments) (request) | about 90 staff API calls per request plus link opens (assumption) |
| L06 | invocations per month on Arm (request) | one invocation per API call (assumption) |
| L07 | GB-seconds per month on Arm (GB-second) | invocations x 0.3 s x 512 MB (assumption) |
| L08 | write request units per month (one per 1 KB written) (write request unit) | customers, requests, items, links and status updates, 1 KB ea[ch — cut off in video] |
| L09 | read request units per month (one per strongly consistent 4 KB read, half for eventually consistent) (read request unit) | page loads and link opens, several reads each (assumption) |
| L10 | GB-month stored (Standard table class) (GB-month) | four small tables and their indexes, under 1 GB (assumption) |
| L11 | recipients per month (each address an email goes to) (count) | one links email per request plus one business notice per file [cut off in video] |
| L12 | GB delivered to viewers from the US edge group (GB) | the staff web app for 4 staff, under 1 GB a month (assumption) |
| L13 | HTTPS requests from the US edge group (request) | 4 staff x 20 days x about 125 requests (assumption) |
| L14 | monthly active users, Essentials tier (monthly active user) | staff who sign in each month; free tier excluded (assumption) |
| L15 | GB of logs ingested per month (Standard log class) (GB) | function logs (assumption) |
| L16 | GB-month of logs stored (compressed) (GB-month) | logs never expire; one year of ingest kept (assumption) |

Table: Usage assumptions behind the expected quantities (estimate); confirm each one marked (assumption)
