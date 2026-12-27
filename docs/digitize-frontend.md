<!-- Transcribed from video of digitize-frontend.md preview, 2026-12-26. Passages marked [cut off in video] ran past the right edge of the camera frame and could not be read. ASCII mockup spacing is approximate. -->

# Digitize Frontend

What the staff web app in `packages/frontend` does, screen by screen, with ASCII mockups. Everything here comes from the source code (`src/`). The backend calls are described in [digitize-backend-api.md](digitize-backend-api.md).

## 1. Overview

| Item | Detail |
|---|---|
| Users | Staff only. Customers never use this app; they get email links served by the backend `GET /d/{token}` route |
| Stack | React 19, React Router 7, Vite, Tailwind CSS 4, shadcn/ui components (Radix), lucide icons |
| Auth | Cognito hosted sign-in through `react-oidc-context` / `oidc-client-ts` (authorization code + PKCE) |
| Backend | The `digitize-api` HTTP API (`/api/...`) with `Authorization: Bearer <access token>` |
| File upload | Browser `PUT` directly to S3 using a pre-signed URL |

### 1.1 Start-up

1. `main.tsx` fetches `/config.json` (`cache: no-store`). It must contain non-empty strings for `region`, `userPoolId`, `clientId`, `cognitoDomain` and `apiUrl`. Trailing slashes are removed from the two URLs. The file holds no secrets; the CDK deployment writes it.
2. If loading fails, the app shows only the Start-up error screen (§3.1).
3. Otherwise it renders `ConfigContext` → `AuthProvider` → `BrowserRouter` → `App`.

OIDC settings:

- `authority` `https://cognito-idp.<region>.amazonaws.com/<userPoolId>`
- `scope` `openid email profile`
- `redirect_uri` and `post_logout_redirect_uri` are both the site root
- tokens are kept in `sessionStorage`, so they last only as long as the browser tab
- no automatic silent renew
- after the sign-in callback, the `code` and `state` query string is removed from the browser [cut off in video]

### 1.2 Routes

Every route is wrapped in `RequireAuth` and `Layout`:

| Path | Screen | Component |
|---|---|---|
| `/` | Customers list | `pages/CustomersPage.tsx` |
| `/customers/:customerId` | Customer detail | `pages/CustomerDetailPage.tsx` |
| `/requests/:requestId` | Service request detail | `pages/RequestDetailPage.tsx` |
| `*` | Redirects to `/` (replace) | `App.tsx` |

### 1.3 Navigation flow

```
sign-in ==> [ Customers list / ] <=== "Digitize" header link (from any screen)
                 |  ^    ^
   New customer  |  |    "← All customers"
   (dialog)      v  | click name
            [ New customer dialog ] ==> [ Customer detail /customers/:id ] <== "← First Last"
                                              |            |
                                   New service request     Open
                                              v            v
                                        [ Service request detail /requests/:id ]
```

## 2. Shared layout (`components/Layout.tsx`)

Every signed-in screen shows the same header bar above a centered content column (`max-w-5xl`):

```
+------------------------------------------------------------------+
| Digitize                              staff@example.com [Sign out] |
+------------------------------------------------------------------+
|                                                                  |
|                     ( screen content here )                       |
|                                                                  |
+------------------------------------------------------------------+
```

- **Digitize**: link to `/`.
- **Email**: the signed-in user's `email` claim from the ID token.
- **Sign out**: clears the local OIDC user, then sends the browser to `<cognitoDomain>/logout?client_id=...&logout_uri=<origin>/`. Cognito sends the browser back to the root, and `RequireAuth` then starts a new sign-in.

### 2.1 Status badge (`components/StatusBadge.tsx`)

| Status | Badge style | Mockup |
|---|---|---|
| `Received` | secondary (gray) | `( Received )` |
| `Ready` | default (primary) | `[ Ready ]` |
| `Downloaded` | success (green) | `{ Downloaded }` |

## 3. Screens

### 3.1 Start-up error (`main.tsx`)

Shown when `/config.json` can't be loaded or is missing a key. The header is not shown.

```
+------------------------------------------------------------------+
|                                                                  |
|        The app could not start: config.json is missing "apiUrl"  |
|                                                                  |
+------------------------------------------------------------------+
```

Other possible messages include `Could not load /config.json (HTTP 404)`.

### 3.2 Sign-in redirect (`components/RequireAuth.tsx`)

`RequireAuth` shows this while auth is loading or while the browser is being redirected. When the visitor isn't signed in and there's no error or redirect already running, it calls `signinRedirect()` automatically. The visitor then sees the Cognito hosted sign-in page, which this app doesn't render.

```
+------------------------------------------------------------------+
|                                                                  |
|                       Redirecting to sign-in...                  |
|                                                                  |
+------------------------------------------------------------------+
```

### 3.3 Sign-in error (`components/RequireAuth.tsx`)

Shown when the OIDC library reports an error, for example a failed code exchange. Nothing redirects automatically from here.

```
+------------------------------------------------------------------+
|                                                                  |
|                  Sign-in failed: <error message>                 |
|                                                                  |
|                           [ Try again ]                          |
|                                                                  |
+------------------------------------------------------------------+
```

Try again calls `signinRedirect()` again.

### 3.4 Customers list (`/`, `pages/CustomersPage.tsx`)

Lists every customer (`GET /api/customers`). The API returns them newest first, by creation time.

```
+------------------------------------------------------------------+
| Digitize                              staff@example.com [Sign out] |
+------------------------------------------------------------------+
| +--------------------------------------------------------------+ |
| | Customers                                  [ New customer ]  | |
| |                                                              | |
| | Name                Email                 Phone              | |
| | ------------------------------------------------------------ | |
| | Jane Doe            jane@example.com      (555) 123-4567     | |
| | John Smith          john.smith@example.com +1 555 987 6543   | |
| | Ana Lopez           ana@example.org       555.222.3333       | |
| +--------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

The content area has four states:

| State | Shown in the card body |
|---|---|
| Loading | `Loading...` [partly cut off in video] |
| Empty | `No customers yet.` |
| Error | The error message in red (for example `Network error: Failed to fetch`) |
| Loaded | The table above. Each name links to `/customers/:customerId` |

New customer opens the dialog (§3.5).

### 3.5 New customer dialog (`components/NewCustomerForm.tsx`)

A modal dialog over the Customers list.

```
        +--------------------------------------------------+
        | New customer                                 [X] |
        | First name, last name, email and phone number    |
        | are required.                                    |
        |                                                  |
        | First name                                       |
        | [ Jane                                         ] |
        | Last name                                        |
        | [ Doe                                          ] |
        | Email                                            |
        | [ jane@example                                 ] |
        | Phone number                                     |
        | [ (555) 123-4567                               ] |
        | Mailing address (optional)                       |
        | [                                              ] |
        |                                                  |
        | Email is not a valid email address               |
        |                                                  |
        | [ Save customer ]                                |
        +--------------------------------------------------+
```

Fields:

| Field | Input type | Required |
|---|---|---|
| First name | text | yes |
| Last name | text | yes |
| Email | email | yes |
| Phone number | tel | yes |
| Mailing address (optional) | text (single line) | no |

Behavior:

- The browser's built-in validation is off (`noValidate`). On submit, the form checks the fields itself and stops at the first problem: a required field that's blank (`<Label> is required`), or an email that doesn't match `^[^\s@]+@[^\s@]+\.[^\s@]+$`. The field in error gets `aria-invalid`, and the message appears in red above the button.
- Phone format and maximum lengths are checked only by the backend. If the backend rejects the input, its `message` (and `field`) is shown the same way.
- Values are trimmed before sending. A blank mailing address is left out.
- While saving, the button reads `Saving...` and is disabled.
- A network error or another non-API error shows `The customer could not be saved. Please try again.`
- When the save succeeds, the dialog closes and the app goes to the new customer's detail page.
- Closing the dialog (X, Esc or a click outside) throws away what was typed, because the form unmounts.

### 3.6 Customer detail (`/customers/:customerId`, `pages/CustomerDetailPage.tsx`)

Shows one customer and their service requests (`GET /api/customers/{id}`), newest first.

```
+------------------------------------------------------------------+
| Digitize                              staff@example.com [Sign out] |
+------------------------------------------------------------------+
| <- All customers                                                 |
| +--------------------------------------------------------------+ |
| | Jane Doe                                   [ New service request ] |
| | jane@example.com · (555) 123-4567 · 12 Main St, Springfield  | |
| |                                                              | |
| | Received              Status                                 | |
| | ------------------------------------------------------------ | |
| | 2026-12-26 14:30 UTC  ( Received )                    Open   | |
| | 2026-12-20 09:05 UTC  [ Ready ]                       Open   | |
| | 2026-11-02 16:47 UTC  { Downloaded }                  Open   | |
| +--------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

- The mailing address appears in the subtitle only when it is set.
- Times are always shown in UTC as `YYYY-MM-DD HH:MM UTC`, so every staff member sees the same value.
- If there are no requests, the card body shows `No service requests yet.`
- Open goes to `/requests/:requestId`.
- New service request calls `POST /api/customers/{id}/requests`. The button reads `Creating...` and is disabled while that runs. When it succeeds, the app goes to the new request's detail page.
- Loading: `Loading...`.
- Errors: if the load fails or creating a request fails, the whole screen is replaced by the red error message. There's no back link or retry button; use the header link or reload the page.

```
+------------------------------------------------------------------+
| Digitize                              staff@example.com [Sign out] |
+------------------------------------------------------------------+
| Customer not found                                               |
+------------------------------------------------------------------+
```

### 3.7 Service request detail (`/requests/:requestId`, `pages/RequestDetailPage.tsx`)

The main work screen. Staff add media items, upload a digitized file for each one, and email download links to the customer. Data comes from `GET /api/requests/{id}`.

```
+------------------------------------------------------------------+
| Digitize                              staff@example.com [Sign out] |
+------------------------------------------------------------------+
| <- Jane Doe                                                      |
| +--------------------------------------------------------------+ |
| | Service request [ Ready ]              [ Send download links ] |
| | Received 2026-12-26 14:30 UTC                                | |
| |                                                              | |
| | Sent 2 download link(s). They work until 2027-01-02 15:10 UTC. |
| |                                                              | |
| | Form factor  File             Downloaded  Downloaded at      | |
| | ------------------------------------------------------------ | |
| | VHS          wedding-1994.mp4 Yes         2026-12-27 08:12 UTC |
| |                                            [ Replace file ]  | |
| | MiniDV       holiday.mp4      No          [ Replace file ]   | |
| | DVD          No file yet      No          [ Uploading 42% ]  | |
| | CD           No file yet      No          [ Upload file ]    | |
| |                              Upload failed (HTTP 403)        | |
| |                                                              | |
| | [ Media form factor  v ]  [ Add item ]                       | |
| +--------------------------------------------------------------+ |
+------------------------------------------------------------------+
```

**Header area**

- `← First Last` links back to the customer. It's hidden if the API returned no customer.
- The title shows the request status badge, with the received time underneath.

**Items table**

| Column | Content |
|---|---|
| Form factor | `VHS`, `MiniDV`, `DVD`, `CD` or `Other` |
| File | Original file name, or `No file yet` |
| Downloaded | `Yes` / `No` |
| Downloaded at | First download time in UTC, blank if none |
| (actions) | The upload control for the item (§3.7.1) |

If there are no items, the table shows one row: `No items yet.`

**Add item**

```
[ Media form factor  v ]          [ VHS     v ]
+-------------------+
| VHS               |             [ Add item ]  <- enabled once a value is picked
| MiniDV            |
| DVD               |
| CD                |
| Other             |
+-------------------+
```

Pick a value, then click Add item to call `POST /api/requests/{id}/items`. The select is then cleared and the page reloads. Add item is disabled until a value is chosen and while another action is running.

**Send download links**

Clicking it calls `POST /api/requests/{id}/send-links` straight away; there's no confirmation step. When it succeeds:

- A green notice appears: `Sent <n> download link(s). They work until <expiry UTC>.`
- The page reloads, so the status badge updates (usually to `Ready`).

Notes:

- The button is enabled even when no item has a file. In that case the backend answers 409, and the screen shows `No item has an uploaded file yet. Upload at least one file before sending links.`
- If the email fails, the screen shows the backend's 502 message.
- Every click sends a new email with new links. Links sent earlier keep working.

**Feedback and busy state**

- Add item and Send links share one `busy` flag, so both buttons are disabled while either is running. Starting either action clears the previous notice and error.
- Errors appear in red above the table, and the table stays visible.
- If the first load fails, the screen shows only the red error (for example `Service request not found`). While loading it shows `Loading...`.

#### 3.7.1 Item upload control (`components/ItemUpload.tsx`)

Each item row has its own upload control: a hidden `<input type="file">` and a visible button.

| State | Button label | Enabled |
|---|---|---|
| Item has no file | `Upload file` | yes |
| Item has a file | `Replace file` | yes |
| Uploading | `Uploading <n>%` | no |

What happens after a file is picked:

1. `POST /api/items/{id}/upload-url` with `{ file_name: file.name }` returns a pre-signed S3 URL.
2. The file is sent to that URL with an `XMLHttpRequest` `PUT`. The button shows the percentage as the upload goes.
3. `POST /api/items/{id}/upload-complete` with the same file name. The backend confirms the object exists and saves its location on the item.
4. The request page reloads, and the File column shows the new name.

If any step fails, a small red message appears next to the button, for example `Upload failed (HTTP 403)`, `Upload failed: network error`, or `The file was not found in storage. Upload it before confirming.` The button goes back to its idle label and the file input is cleared, so the same file can be picked again.

Notes:

- Uploads aren't tied to the page's `busy` flag. Several items can upload at once, and an upload can run while Add item or Send links is running.
- Replacing a file with the same name overwrites the existing S3 object. Replacing it with a different name stores a new object under a new key. The item then points to the new key, and the old object stays in the bucket.

## 4. API client (`lib/api.ts`)

`useApi()` returns a client that sends the signed-in user's access token as `Authorization: Bearer ...` to `config.apiUrl`. Path IDs are URI-encoded, and bodies are sent as JSON.

| Client method | HTTP call |
|---|---|
| `listCustomers()` | `GET /api/customers` |
| `createCustomer(input)` | `POST /api/customers` |
| `getCustomer(id)` | `GET /api/customers/{id}` |
| `createRequest(customerId)` | `POST /api/customers/{id}/requests` |
| `getRequest(id)` | `GET /api/requests/{id}` |
| `addItem(requestId, factor)` | `POST /api/requests/{id}/items` |
| `getUploadUrl(itemId, fileName)` | `POST /api/items/{id}/upload-url` |
| `completeUpload(itemId, fileName)` | `POST /api/items/{id}/upload-complete` |
| `sendLinks(requestId)` | `POST /api/requests/{id}/send-links` |

How errors are reported (as `ApiError`, with `status`, `message` and an optional `field`):

| Situation | Status | Message |
|---|---|---|
| No access token | 401 | `You are signed out. Please sign in again.` |
| `fetch` throws (network or CORS) | 0 | `Network error: <reason>` |
| Response not OK | HTTP status | Backend `message`, or `Request failed (HTTP <status>)` |

Because silent renew is off, once the access token expires API calls fail with the backend's `401 Unauthorized` until the user signs out and back in, or reloads the page and goes through sign-in [again — cut off in video].

## 5. Test IDs

Each interactive or asserted element has a `data-testid`, for use by component tests (`src/__tests__/`) and end-to-end tests:

| Screen | Test IDs |
|---|---|
| Layout | `header-home-link`, `header-user-email`, `header-sign-out-button` |
| Auth | `auth-redirecting`, `auth-error`, `auth-retry-button` |
| Customers | `customers-new-button`, `customers-table`, `customers-table-row-<id>`, `customers-table-link-<id>`, `customers-empty`, `customers-error` |
| New customer | `new-customer-dialog`, `new-customer-form`, `new-customer-<field>-input`, `new-customer-error`, `new-customer-submit-button` |
| Customer detail | `customer-back-link`, `customer-name`, `customer-new-request-button`, `customer-requests-table`, `customer-requests-row-<id>`, `customer-requests-open-link-<id>`, `customer-requests-empty`, `customer-error` |
| Request detail | `request-customer-link`, `request-status`, `request-send-links-button`, `request-notice`, `request-error`, `request-items-table`, `request-items-row-<id>`, `item-file-name-<id>`, `item-downloaded-<id>`, `item-downloaded-time-<id>`, `request-add-item-select`, `request-add-item-option-<factor>`, `request-add-item-button` |
| Item upload | `item-upload-<id>`, `item-upload-input-<id>`, `item-upload-button-<id>`, `item-upload-error-<id>` |

In `new-customer-<field>-input`, only the first `_` in the field name becomes a `-`. So the IDs are `first-name`, `last-name`, `email`, `phone-number` and `mailing-address`.
