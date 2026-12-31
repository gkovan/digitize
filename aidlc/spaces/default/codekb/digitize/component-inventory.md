# Component Inventory

## Overview

| Component | Location | Type |
|---|---|---|
| Staff Web App | packages/frontend | SPA |
| Staff API | packages/backend/src/handlers/api.ts | Lambda |
| Public Download Handler | packages/backend/src/handlers/download.ts | Lambda |
| Data Access Layer | packages/backend/src/lib/repo.ts | Library |
| Backend Shared Libraries | packages/backend/src/lib | Library |
| Infrastructure Stack | packages/infra | CDK app |

## Staff Web App

Sign-in, customer list and detail, request detail, file upload, send links, sign out. Depends on Cognito, the Staff API, S3 and `/config.json`. Has no per-user logic beyond showing the email in the header.

## Staff API

Nine routes: validation, record creation, upload signing, link creation and the customer email. Depends on the Data Access Layer and Backend Shared Libraries.

## Public Download Handler

Token check, first-download recording, business notice, status update, redirect. Depends on the Data Access Layer and Backend Shared Libraries.

## Data Access Layer

Reads and writes the four tables.

## Backend Shared Libraries

`storage` (presign, head), `email` (SES), `validation`, `ids` (tokens, object keys), `serialize`, `status`, `http`, `config`, `logger`, `types`.

## Infrastructure Stack

Constructs `DigitizeData`, `DigitizeStorage`, `DigitizeWebDistribution`, `DigitizeWebDeployment`, `DigitizeAuth`, `DigitizeEmail`, `DigitizeApi`.
