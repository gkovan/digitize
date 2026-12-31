/**
 * Public download Lambda (`digitize-download`).
 *
 * `GET /d/{token}`. No authorizer: a valid, unexpired token is the credential.
 * Any failure returns an HTML page and never an S3 URL. See
 * docs/digitize-backend-api.md.
 */

import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import { filesBucket, senderEmail } from '../lib/config.js';
import { sendPlainTextEmail } from '../lib/email.js';
import { fileNameFromKey } from '../lib/ids.js';
import { logError, logInfo, logWarn } from '../lib/logger.js';
import {
  getAccount,
  getCustomer,
  getItem,
  getLink,
  getRequest,
  listItemsByRequest,
  markItemDownloaded,
  setRequestStatus,
} from '../lib/repo.js';
import { allFilesDownloaded } from '../lib/status.js';
import { presignDownload } from '../lib/storage.js';
import type { Customer, Item } from '../lib/types.js';
import { getUserEmail } from '../lib/users.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

const HTML_HEADERS: Record<string, string> = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
};

function htmlPage(title: string, message: string): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; display: flex; min-height: 100vh;
         align-items: center; justify-content: center; background: #f8fafc; color: #0f172a; }
  main { max-width: 32rem; padding: 2rem; text-align: center; }
  h1 { font-size: 1.5rem; margin: 0 0 0.75rem; }
  p { margin: 0; color: #475569; }
</style>
</head>
<body>
<main>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(message)}</p>
</main>
</body>
</html>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlResponse(statusCode: number, title: string, message: string): APIGatewayProxyResultV2 {
  return { statusCode, headers: HTML_HEADERS, body: htmlPage(title, message) };
}

const PAGE_NOT_FOUND = () =>
  htmlResponse(404, 'Link not found', 'This download link is not valid.');
const PAGE_EXPIRED = () =>
  htmlResponse(410, 'Link expired', 'This download link has expired. Ask for a new one.');
const PAGE_ERROR = () =>
  htmlResponse(500, 'Something went wrong', 'Please try again later.');

/**
 * Sends the owning provider a notice on the first download. An ownerless job
 * gets none. Best effort: failures are logged and never stop the download.
 */
async function notifyProvider(item: Item, when: string): Promise<void> {
  try {
    const customer = await loadCustomerForItem(item);
    if (!customer?.owner_id) {
      logInfo('download.notifyProvider.skipped', { item_id: item.item_id });
      return;
    }
    const account = await getAccount(customer.owner_id);
    if (!account) {
      logWarn('download.notifyProvider.noAccount', { item_id: item.item_id });
      return;
    }
    const to = await getUserEmail(account.cognito_sub);
    if (!to) {
      logWarn('download.notifyProvider.noEmail', { item_id: item.item_id });
      return;
    }
    const fileName = item.s3_key ? fileNameFromKey(item.s3_key) : 'download';
    const body = [
      'A customer downloaded a file.',
      '',
      `Customer: ${customer.first_name} ${customer.last_name} <${customer.email}>`,
      `Request: ${item.service_request_id}`,
      `Item: ${item.item_id}`,
      `Media: ${item.media_form_factor}`,
      `File: ${fileName}`,
      `Time (UTC): ${when}`,
    ].join('\n');
    const sent = await sendPlainTextEmail({
      from: senderEmail(),
      to,
      subject: 'Digitize: a customer downloaded a file',
      body,
    });
    // A failed send is already logged by sendPlainTextEmail.
    if (sent) {
      logInfo('download.notifyProvider', { item_id: item.item_id });
    }
  } catch (error) {
    logError('download.notifyProvider', error, { item_id: item.item_id });
  }
}

/** Recalculates the request status after a download. Best effort. */
async function updateRequestStatus(item: Item): Promise<void> {
  try {
    const request = await getRequest(item.service_request_id);
    if (!request) return;
    const items = await listItemsByRequest(item.service_request_id);
    // The GSI is eventually consistent; apply this download to the listed items.
    const applied = items.map((i) =>
      i.item_id === item.item_id ? { ...i, downloaded_by_customer: true } : i,
    );
    if (allFilesDownloaded(applied) && request.status !== 'Downloaded') {
      await setRequestStatus(item.service_request_id, 'Downloaded');
    }
    logInfo('download.updateRequestStatus', { service_request_id: item.service_request_id });
  } catch (error) {
    logError('download.updateRequestStatus', error, {
      service_request_id: item.service_request_id,
    });
  }
}

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyResultV2> {
  try {
    const token = event.pathParameters?.token ?? '';

    // Malformed token: no database lookup.
    if (!TOKEN_RE.test(token)) {
      return PAGE_NOT_FOUND();
    }

    const link = await getLink(token);
    if (!link) {
      return PAGE_NOT_FOUND();
    }

    const expiresMs = Date.parse(link.expires_at);
    if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
      return PAGE_EXPIRED();
    }

    const item = await getItem(link.item_id);
    const bucket = filesBucket();
    if (!item || !item.s3_key || item.s3_bucket !== bucket) {
      return PAGE_NOT_FOUND();
    }

    // First download: record it, notify, recalculate status. Done before signing.
    const when = new Date().toISOString();
    const isFirst = await markItemDownloaded(item.item_id, when);
    if (isFirst) {
      logInfo('download.first', { item_id: item.item_id });
      await notifyProvider(item, when);
      await updateRequestStatus({ ...item, downloaded_by_customer: true });
    }

    const originalName = fileNameFromKey(item.s3_key);
    const url = await presignDownload(bucket, item.s3_key, originalName);

    logInfo('download.handler', { item_id: item.item_id, first: isFirst });
    return {
      statusCode: 302,
      headers: {
        location: url,
        'cache-control': 'no-store',
        'referrer-policy': 'no-referrer',
      },
    };
  } catch (error) {
    logError('download.handler', error);
    return PAGE_ERROR();
  }
}

async function loadCustomerForItem(item: Item): Promise<Customer | undefined> {
  const request = await getRequest(item.service_request_id);
  if (!request) return undefined;
  return getCustomer(request.customer_id);
}
