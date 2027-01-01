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

Parts: `RequireAuth` (sign-in guard), `Layout` (header and sign out), three pages, `NewCustomerForm`, `ItemUpload`, `StatusBadge`, shadcn-style `components/ui/`, and `lib/api` (client), `lib/config`, `lib/upload`.

## Staff API

Nine routes: validation, account lookup and ownership checks, record creation, upload signing, link creation and the customer email. Depends on the Data Access Layer and Backend Shared Libraries.

## Public Download Handler

Token check, first-download recording, provider notice, status update, redirect. Depends on the Data Access Layer, Backend Shared Libraries and Cognito.

## Data Access Layer

Reads and writes the DynamoDB tables.

## Backend Shared Libraries

`ownership`, `users` (provider email lookup), `storage` (presign, head), `email` (SES), `validation`, `ids` (tokens, object keys), `serialize`, `status`, `http`, `config`, `logger`, `types`.

## Infrastructure Stack

Constructs `DigitizeData`, `DigitizeStorage`, `DigitizeWebDistribution`, `DigitizeWebDeployment`, `DigitizeAuth`, `DigitizeEmail`, `DigitizeApi`, plus `lib/environments.ts`. Bundles the backend handlers and uploads the frontend build.
