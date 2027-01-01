# API Documentation

## Staff API

HTTP API, payload 2.0, Cognito JWT authorizer (`packages/infra/lib/api.ts`). The handler rejects a request with no `sub` claim (401), resolves `sub` to a provider account (403 if none) and limits each route to that account's records. A record owned by another provider returns the same 404 as an unknown ID (`lib/ownership.ts`). Backend statements here come from a skim; bodies and status codes come from the earlier scan.

| Method and path | Body | Success | Errors | Scope of access |
|---|---|---|---|---|
| GET `/api/customers` | none | 200 `{customers}` newest first | none specific | Caller's customers |
| POST `/api/customers` | first_name, last_name, email, phone_number, mailing_address? | 201 Customer | 400, 413 | Caller becomes owner |
| GET `/api/customers/{customerId}` | none | 200 `{customer, requests}` | 400, 404 | Owned customer |
| POST `/api/customers/{customerId}/requests` | none | 201 ServiceRequest | 400, 404 | Owned customer |
| GET `/api/requests/{requestId}` | none | 200 `{request, customer?, items}` | 400, 404 | Owned request |
| POST `/api/requests/{requestId}/items` | media_form_factor | 201 Item | 400, 404, 413 | Owned request |
| POST `/api/items/{itemId}/upload-url` | file_name | 200 `{item_id, upload_url, s3_key}` | 400, 404, 413 | Owned item |
| POST `/api/items/{itemId}/upload-complete` | file_name | 200 Item | 400, 404, 409, 413 | Owned item |
| POST `/api/requests/{requestId}/send-links` | none | 200 `{status, links_sent, expires_at}` | 400, 404, 409, 502 | Owned request |

All routes can also return 401, 403 and 500. The API Gateway authorizer answers a missing or expired token with 401 before the Lambda runs.

## Public Download API

`GET /d/{token}`, no authorizer. The token is the credential.

| Condition | Response |
|---|---|
| Malformed or unknown token, missing item or file, wrong bucket | 404 HTML |
| Expired token | 410 HTML |
| Unexpected error | 500 HTML |
| Valid | 302 to a pre-signed S3 GET |

## Contracts

- Errors: `{ "message": string, "field"?: string }`.
- Path IDs must be UUIDs. Bodies are limited to 16 KiB.
- Responses are the stored records with empty fields removed (`lib/serialize.ts`, which changed with the multi-user work and was not re-read).
- Field lists are in `architecture.md` (Data Model). Full validation rules are in `docs/digitize-backend-api.md`.

## Client

`packages/frontend/src/lib/api.ts` has one method per staff route and sends `Authorization: Bearer <access token>`. `useApi()` binds the client to the current token. A missing token throws `ApiError(401)` without a request; a network failure throws `ApiError(0)`; a non-OK response throws `ApiError(status, message, field)`. There is no retry, refresh or shared 401 handler.

## Other endpoints the web app uses

| Endpoint | Used by |
|---|---|
| `GET /config.json` | `lib/config.ts`, at startup |
| Cognito authorize and token | `oidc-client-ts` |
| Cognito `/logout` | `components/Layout.tsx` |

## Internal interface

`lib/repo.ts` is the DynamoDB access layer (skimmed this run). Handlers check ownership through `lib/ownership.ts`.
