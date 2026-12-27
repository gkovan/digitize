<!-- Transcribed from video of digitize-backend-api.md preview, 2026-12-26. Passages marked [cut off in video] ran past the right edge of the camera frame and could not be read. -->

# Digitize Backend API

How the Lambda handlers in `packages/backend` behave over HTTP. Everything here comes from the source code (`src/handlers/api.ts`, `src/handlers/download.ts` and the modules [cut off in video]

The backend has two Lambda functions behind an API Gateway HTTP API (payload format 2.0):

| Lambda | Routes | Auth | Response type |
|---|---|---|---|
| `digitize-api` | `/api/...` (9 routes) | Cognito JWT authorizer (staff) | JSON |
| `digitize-download` | `GET /d/{token}` | None. The link token is the credential | HTML page or 302 redirect |

## 1. Staff API (`digitize-api`)

### 1.1 Common behavior

**Authentication.** API Gateway checks the Cognito JWT on every route. The handler checks again: if `requestContext.authorizer.jwt.claims.sub` is missing it returns `401 {"message":"Unauthorized"}` before it looks at the route.

**Routing.** The handler matches on `event.routeKey`. A route key it doesn't know returns `404 {"message":"Not found"}`.

**Response headers** (every JSON response):

```
content-type: application/json; charset=utf-8
cache-control: no-store
x-content-type-options: nosniff
```

**Error body.** Every error has this shape. `field` is included only when one input field caused the error:

```json
{ "message": "Email is not a valid email address", "field": "email" }
```

[cut off in video] `customerId`, `requestId` and `itemId` must be UUIDs, or the response is `400` with `field` set to the parameter name (for example `{"message":"customerId must be a [cut off in video]

**Request bodies** (`parseJsonBody`):

| Condition | Result |
|---|---|
| Body missing or empty | Read as `{}` (then usually fails field validation) |
| Base64-encoded body | Decoded as UTF-8 first |
| Larger than 16 KiB | `413 Request body is too large` |
| Not valid JSON | `400 Request body must be valid JSON` (`field: "body"`) |
| JSON but not an object (array, string, null...) | `400 Request body must be a JSON object` (`field: "body"`) |

Unexpected errors (DynamoDB, S3, missing env var...) are logged as `api.handler` with the route key and API Gateway request ID, and return `500 {"message":"Internal [cut off in video]

### 1.2 Data shapes

**Customer**

```json
{
  "customer_id": "uuid",
  "first_name": "string",
  "last_name": "string",
  "email": "string",
  "phone_number": "string",
  "mailing_address": "string (optional)",
  "created_at": "ISO-8601 UTC"
}
```

**ServiceRequest**

```json
{
  "service_request_id": "uuid",
  "customer_id": "uuid",
  "date": "ISO-8601 UTC (when it was received)",
  "status": "Received | Ready | Downloaded"
}
```

**Item.** API responses also include a computed `file_name`:

```json
{
  "item_id": "uuid",
  "service_request_id": "uuid",
  "media_form_factor": "VHS | MiniDV | DVD | CD | Other",
  "downloaded_by_customer": false,
  "s3_bucket": "string (once a file is confirmed)",
  "s3_key": "string (once a file is confirmed)",
  "time_downloaded_by_customer": "ISO-8601 UTC (after first download)",
  "file_name": "string (derived from s3_key; omitted when there is no file)"
}
```

Fields that have no value are left out of the JSON rather than sent as `null`.

### 1.3 Endpoints

`GET /api/customers`

Lists all customers, newest first (sorted by `created_at`). The table is read with a full paginated scan.

- `200 { "customers": [Customer, ...] }`

`POST /api/customers`

Creates a customer. Text fields are trimmed. Validation stops at the first failing field, in this order:

| Field | Required | Max length | Extra rule |
|---|---|---|---|
| `first_name` | yes | 100 | no control characters |
| `last_name` | yes | 100 | no control characters |
| `email` | yes | 254 | no control characters; must match `^[^\s@]+@[^\s@]+\.[^\s@]+$` |
| `phone_number` | yes | 30 | no control characters; only digits, spaces and `+ ( ) - .`, 7–30 characters |
| `mailing_address` | no | 500 | control characters allowed (so newlines work) |

A value that is missing, `null` or only whitespace counts as absent. A value that isn't a string gets `"<Label> must be text"`. Keys not in [cut off in video]

- `201 Customer`, with a new UUID and `created_at`
- `400` validation error with `field`

`GET /api/customers/{customerId}`

Returns one customer and their service requests, newest first (sorted by `date`, read from the `customer_id-index` GSI).

- `200 { "customer": Customer, "requests": [ServiceRequest, ...] }`
- `404 Customer not found`

`POST /api/customers/{customerId}/requests`

Creates a service request for the customer. It takes no body. `status` starts as `Received` and `date` is the current UTC time.

- `201 ServiceRequest`
- `404 Customer not found`

`GET /api/requests/{requestId}`

Returns the request, its customer and its items (from the `service_request_id-index` GSI, which is eventually consistent).

- `200 { "request": ServiceRequest, "customer": Customer, "items": [Item, ...] }`. If the customer record is missing [cut off in video]
- `404 Service request not found`

`POST /api/requests/{requestId}/items`

Adds a media item to the request.

Body: `{ "media_form_factor": "VHS" | "MiniDV" | "DVD" | "CD" | "Other" }`. The match is exact and case-sensitive.

- `201 Item`, with `downloaded_by_customer: false` and no file
- `400 Media form factor must be one of VHS, MiniDV, DVD, CD, Other` (`field: "media_form_factor"`)
- `404 Service request not found`

`POST /api/items/{itemId}/upload-url`

Returns a pre-signed S3 `PUT` URL. The browser uses it to upload the item's file straight to S3.

Body: `{ "file_name": "original-name.mp4" }`

File-name handling:

- Any directory part is removed (everything up to the last `/` or `\`), then control characters are removed and the result is trimmed.
- The request is rejected if nothing usable is left (empty, `.`, `..`) or the name is longer than 200 characters.

The S3 key is built as:

```
<first_name>+<last_name>/<YYYY-MM-DD of request date, UTC>/<itemId>--<file_name>
```

Slashes, backslashes and control characters are removed from the name parts. An empty name part becomes `unknown`.

- `200 { "item_id": "uuid", "upload_url": "https://...", "s3_key": "..." }`. The URL is valid for 15 minutes. The client must `PUT` the file to it wi[th — cut off in video] S3 client signs with `requestChecksumCalculation: WHEN_REQUIRED`).
- `400 File name is required` / `File name must be at most 200 characters` (`field: "file_name"`)
- `404 Item not found` / `Service request not found` / `Customer not found`

This call doesn't change the item. Calling it again, or uploading again, overwrites the same key in S3.

`POST /api/items/{itemId}/upload-complete`

Confirms an upload and saves the file location on the item.

Body: `{ "file_name": "original-name.mp4" }`. Send the same name you sent to `upload-url`. The handler rebuilds the key from that name and checks it with S3 `Hea[dObject — cut off in video]

- `200 Item`, with `s3_bucket`, `s3_key` and `file_name` set
- `409 The file was not found in storage. Upload it before confirming.`
- `400` / `404` as for `upload-url`

`POST /api/requests/{requestId}/send-links`

Emails the customer one download link for each item that has a confirmed file, then updates the request status. It takes no body.

What it does, in order:

1. Loads the request, the customer and the items. Items without `s3_key` are skipped.
2. For each item with a file, generates a new random token (32 bytes, base64url, 43 characters) and saves a `digitize-download-link` row. The link expires 7 days from now. T[he TTL — cut off in video] deletes the row 30 days after it expires.
3. Sends one plain-text SES email to the customer's address, with a `<LINK_BASE_URL>/d/<token>` URL for each file.
4. Sets the request status: `Downloaded` if every item with a file has already been downloaded, otherwise `Ready`.

- `200 { "status": "Ready" | "Downloaded", "links_sent": <n>, "expires_at": "ISO-8601 UTC" }`
- `409 No item has an uploaded file yet. Upload at least one file before sending links.`
- `502 The email could not be sent. The request status was not changed; try again.`
- `404 Service request not found` / `Customer not found`

Notes:

- Each call creates new tokens. Links sent earlier keep working until they expire. Nothing revokes them.
- If the email fails, the link rows written in step 2 stay in the table. They are valid tokens that nobody received.

## 2. Public download route (`digitize-download`)

`GET /d/{token}`

Customers open this from the email. There is no authorizer: having a token that exists and hasn't expired is what grants access. Any failure returns an HTML page and never an S3 URL.

| Condition | Response |
|---|---|
| `token` isn't 43 characters of `[A-Za-z0-9_-]` | `404` "Link not found" page (no database lookup) |
| Token not in `digitize-download-link` | `404` "Link not found" |
| `expires_at` is in the past or can't be parsed | `410` "Link expired" |
| Item missing, has no `s3_key`, or its `s3_bucket` isn't the configured `FILES_BUCKET` | `404` "Link not found" |
| Any unexpected error | `500` "Something went wrong" |
| Success | `302` redirect to a pre-signed S3 `GET` URL |

The pre-signed URL is valid for 15 minutes. It sets `Content-Disposition: attachment; filename*=UTF-8''<encoded original name>` so the browser downloads the file. The original [name — cut off in video] comes from the S3 key, or `download` if it can't be read.

**First download.** On every successful request the handler runs a conditional update that marks the item downloaded. The update succeeds only the first time. When it does:

- `downloaded_by_customer` becomes `true` and `time_downloaded_by_customer` is set.
- A plain-text notice is emailed to `NOTIFY_EMAIL` with the customer name and email, the request ID, the item ID, the media type, the file name and the UTC time. This is best effort: if it fails, the [error is — cut off in video] logged and the download still goes ahead.
- The request status is recalculated. It becomes `Downloaded` once every item with a file has been downloaded. This is also best effort and only logged if it fails. Because the item index is eventu[ally — cut off in video] consistent, the handler applies the current download to the listed items itself before calculating.

Later downloads with the same link, or with another valid link for the same item, redirect as normal but send no email and change no data.

The item is marked downloaded before the S3 URL is signed. If signing fails, the customer sees the 500 page, but the item is already recorded as downloaded and the notice has been sent.

**Headers on HTML pages:**

```
content-type: text/html; charset=utf-8
cache-control: no-store
x-content-type-options: nosniff
referrer-policy: no-referrer
content-security-policy: default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'
```

**Headers on the redirect:** `location`, `cache-control: no-store`, `referrer-policy: no-referrer`.

## 3. Request status lifecycle

```
Received —send-links—> Ready —all files downloaded—> Downloaded
```

- `Received`: set when the request is created.
- `Ready`: set by `send-links` when at least one item with a file hasn't been downloaded yet.
- `Downloaded`: set when every item that has a file has been downloaded, either by the download route or by `send-links` if they were all downloaded already.

The status never goes back to an earlier value by itself. If a file is added to an item later and links are sent again, `send-links` sets `Ready` again.

## 4. Configuration

All values come from Lambda environment variables. A missing one causes a `ConfigError` on first use, which shows up as a 500.

| Variable | Used for |
|---|---|
| `CUSTOMER_TABLE` | `digitize-customer` table |
| `REQUEST_TABLE` | `digitize-service-request` table (GSI `customer_id-index`) |
| `ITEM_TABLE` | `digitize-item` table (GSI `service_request_id-index`) |
| `LINK_TABLE` | `digitize-download-link` table (TTL attribute `ttl_epoch`) |
| `FILES_BUCKET` | S3 bucket for the digitized files |
| `SENDER_EMAIL` | SES `From` address |
| `NOTIFY_EMAIL` | Business address that receives download notices |
| `LINK_BASE_URL` | Base URL of the download route. Trailing slashes are removed. |

There are no credentials in the configuration. AWS access comes from each Lambda's IAM execution role.

## 5. Logging

The handlers write structured JSON lines to CloudWatch Logs (`{"level","operation",...}`). Errors include `errorName` and `errorMessage`. Link tokens and file contents are never logged. The [cut off in video] operation names are `api.handler`, `download.handler`, `download.first`, `download.notifyBusiness`, `download.updateRequestStatus`, `email.sent`, `email.send`, `repo.<operation>` [cut off in video] and `storage.<operation>`.
