# API Documentation

## Staff API

HTTP API, payload 2.0, Cognito JWT authorizer (`packages/infra/lib/api.ts`). The handler rejects a request with no `sub` claim (`api.ts:325-328`) and never uses `sub` again. **No endpoint checks who owns a record**: any signed-in account can use any ID.

| Method and path | Body | Success | Errors | Access check today |
|---|---|---|---|---|
| GET `/api/customers` | none | 200 `{customers}` newest first | none specific | Returns every customer |
| POST `/api/customers` | first_name, last_name, email, phone_number, mailing_address? | 201 Customer | 400, 413 | No owner recorded |
| GET `/api/customers/{customerId}` | none | 200 `{customer, requests}` | 400, 404 | Existence only |
| POST `/api/customers/{customerId}/requests` | none | 201 ServiceRequest | 400, 404 | Existence only |
| GET `/api/requests/{requestId}` | none | 200 `{request, customer?, items}` | 400, 404 | Request existence only; still returns if the customer is missing |
| POST `/api/requests/{requestId}/items` | media_form_factor | 201 Item | 400, 404, 413 | Request existence only |
| POST `/api/items/{itemId}/upload-url` | file_name | 200 `{item_id, upload_url, s3_key}` | 400, 404, 413 | Item, request, customer existence |
| POST `/api/items/{itemId}/upload-complete` | file_name | 200 Item | 400, 404, 409, 413 | Same |
| POST `/api/requests/{requestId}/send-links` | none | 200 `{status, links_sent, expires_at}` | 400, 404, 409, 502 | Request and customer existence |

All routes can also return 401 and 500.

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
- Responses are the stored records with empty fields removed (`lib/serialize.ts`), so any new attribute, such as an owner ID, is returned to the client unless excluded.
- Field lists are in `architecture.md` (Data Model). Full validation rules are in `docs/digitize-backend-api.md`.

## Client

`packages/frontend/src/lib/api.ts` has one method per staff route and sends `Authorization: Bearer <access token>`.

## Internal interface

`lib/repo.ts` is the only DynamoDB access. Its functions take record IDs only; none takes a caller or owner.
