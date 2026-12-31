/**
 * Staff API Lambda (`digitize-api`).
 *
 * Nine JSON routes behind an API Gateway HTTP API (payload format 2.0) with a
 * Cognito JWT authorizer. See docs/digitize-backend-api.md.
 */

import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyResultV2,
} from 'aws-lambda';
import {
  filesBucket,
  linkBaseUrl,
  senderEmail,
} from '../lib/config.js';
import { sendPlainTextEmail } from '../lib/email.js';
import {
  badGateway,
  conflict,
  errorResponse,
  HttpError,
  jsonResponse,
} from '../lib/http.js';
import { buildS3Key, fileNameFromKey, newLinkToken, newUuid } from '../lib/ids.js';
import { logError, logInfo, logWarn } from '../lib/logger.js';
import { loadOwnedCustomer, loadOwnedItem, loadOwnedRequest } from '../lib/ownership.js';
import {
  findAccountBySub,
  listCustomersByOwner,
  listItemsByRequest,
  listRequestsByCustomer,
  putCustomer,
  putItem,
  putLink,
  putRequest,
  setItemFile,
  setRequestStatus,
} from '../lib/repo.js';
import { serializeCustomer, serializeItem, serializeRequest } from '../lib/serialize.js';
import { statusAfterSendLinks } from '../lib/status.js';
import { objectExists, presignUpload } from '../lib/storage.js';
import type { Customer, Item, ServiceRequest } from '../lib/types.js';
import {
  cleanFileName,
  parseJsonBody,
  requireUuid,
  validateCustomerInput,
  validateMediaFormFactor,
} from '../lib/validation.js';

const LINK_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const LINK_TTL_AFTER_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000; // 30 days after expiry

function nowIso(): string {
  return new Date().toISOString();
}

// ---- Route handlers ---------------------------------------------------------

async function handleListCustomers(
  _event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const customers = await listCustomersByOwner(ownerId);
  return jsonResponse(200, { customers: customers.map(serializeCustomer) });
}

async function handleCreateCustomer(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const body = parseJsonBody(event);
  const input = validateCustomerInput(body);
  const customer: Customer = {
    customer_id: newUuid(),
    first_name: input.first_name,
    last_name: input.last_name,
    email: input.email,
    phone_number: input.phone_number,
    created_at: nowIso(),
    owner_id: ownerId,
  };
  if (input.mailing_address !== undefined) {
    customer.mailing_address = input.mailing_address;
  }
  await putCustomer(customer);
  return jsonResponse(201, serializeCustomer(customer));
}

async function handleGetCustomer(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const customerId = requireUuid(event.pathParameters?.customerId, 'customerId');
  const customer = await loadOwnedCustomer(customerId, ownerId);
  const requests = await listRequestsByCustomer(customerId);
  return jsonResponse(200, {
    customer: serializeCustomer(customer),
    requests: requests.map(serializeRequest),
  });
}

async function handleCreateRequest(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const customerId = requireUuid(event.pathParameters?.customerId, 'customerId');
  await loadOwnedCustomer(customerId, ownerId);
  const request: ServiceRequest = {
    service_request_id: newUuid(),
    customer_id: customerId,
    date: nowIso(),
    status: 'Received',
  };
  await putRequest(request);
  return jsonResponse(201, serializeRequest(request));
}

async function handleGetRequest(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const requestId = requireUuid(event.pathParameters?.requestId, 'requestId');
  const { request, customer } = await loadOwnedRequest(requestId, ownerId);
  const items = await listItemsByRequest(requestId);
  return jsonResponse(200, {
    request: serializeRequest(request),
    customer: serializeCustomer(customer),
    items: items.map(serializeItem),
  });
}

async function handleAddItem(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const requestId = requireUuid(event.pathParameters?.requestId, 'requestId');
  const body = parseJsonBody(event);
  const formFactor = validateMediaFormFactor(body);
  await loadOwnedRequest(requestId, ownerId);
  const item: Item = {
    item_id: newUuid(),
    service_request_id: requestId,
    media_form_factor: formFactor,
    downloaded_by_customer: false,
  };
  await putItem(item);
  return jsonResponse(201, serializeItem(item));
}

async function handleUploadUrl(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const itemId = requireUuid(event.pathParameters?.itemId, 'itemId');
  const body = parseJsonBody(event);
  const fileName = cleanFileName(body);
  const { request, customer } = await loadOwnedItem(itemId, ownerId);
  const key = buildS3Key({
    firstName: customer.first_name,
    lastName: customer.last_name,
    requestDate: request.date,
    itemId,
    fileName,
  });
  const bucket = filesBucket();
  const uploadUrl = await presignUpload(bucket, key);
  return jsonResponse(200, { item_id: itemId, upload_url: uploadUrl, s3_key: key });
}

async function handleUploadComplete(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const itemId = requireUuid(event.pathParameters?.itemId, 'itemId');
  const body = parseJsonBody(event);
  const fileName = cleanFileName(body);
  const { item, request, customer } = await loadOwnedItem(itemId, ownerId);
  const key = buildS3Key({
    firstName: customer.first_name,
    lastName: customer.last_name,
    requestDate: request.date,
    itemId,
    fileName,
  });
  const bucket = filesBucket();
  const exists = await objectExists(bucket, key);
  if (!exists) {
    throw conflict('The file was not found in storage. Upload it before confirming.');
  }
  await setItemFile(itemId, bucket, key);
  const updated: Item = { ...item, s3_bucket: bucket, s3_key: key };
  return jsonResponse(200, serializeItem(updated));
}

async function handleSendLinks(
  event: APIGatewayProxyEventV2,
  ownerId: string,
): Promise<APIGatewayProxyResultV2> {
  const requestId = requireUuid(event.pathParameters?.requestId, 'requestId');
  const { customer } = await loadOwnedRequest(requestId, ownerId);
  const items = await listItemsByRequest(requestId);
  const withFile = items.filter((i) => i.s3_key);
  if (withFile.length === 0) {
    throw conflict(
      'No item has an uploaded file yet. Upload at least one file before sending links.',
    );
  }

  const now = Date.now();
  const expiresAt = new Date(now + LINK_LIFETIME_MS).toISOString();
  const ttlEpoch = Math.floor((now + LINK_LIFETIME_MS + LINK_TTL_AFTER_EXPIRY_MS) / 1000);
  const base = linkBaseUrl();

  // Create a fresh token row per item with a file.
  const lines: string[] = [];
  for (const item of withFile) {
    const token = newLinkToken();
    await putLink({
      token,
      item_id: item.item_id,
      expires_at: expiresAt,
      ttl_epoch: ttlEpoch,
    });
    const label = item.s3_key ? fileNameFromKey(item.s3_key) : 'file';
    lines.push(`${label}: ${base}/d/${token}`);
  }

  const emailBody = [
    `Hello ${customer.first_name},`,
    '',
    'Your digitized files are ready. Use the links below to download them.',
    'Each link works for 7 days.',
    '',
    ...lines,
    '',
    'Thank you.',
  ].join('\n');

  const sent = await sendPlainTextEmail({
    from: senderEmail(),
    to: customer.email,
    subject: 'Your digitized files are ready',
    body: emailBody,
  });
  if (!sent) {
    // Status is not changed; the written link rows stay in the table.
    throw badGateway(
      'The email could not be sent. The request status was not changed; try again.',
    );
  }

  const status = statusAfterSendLinks(items);
  await setRequestStatus(requestId, status);

  return jsonResponse(200, {
    status,
    links_sent: withFile.length,
    expires_at: expiresAt,
  });
}

// ---- Dispatch ---------------------------------------------------------------

type RouteHandler = (
  event: APIGatewayProxyEventV2,
  ownerId: string,
) => Promise<APIGatewayProxyResultV2>;

const ROUTES: Record<string, RouteHandler> = {
  'GET /api/customers': handleListCustomers,
  'POST /api/customers': handleCreateCustomer,
  'GET /api/customers/{customerId}': handleGetCustomer,
  'POST /api/customers/{customerId}/requests': handleCreateRequest,
  'GET /api/requests/{requestId}': handleGetRequest,
  'POST /api/requests/{requestId}/items': handleAddItem,
  'POST /api/items/{itemId}/upload-url': handleUploadUrl,
  'POST /api/items/{itemId}/upload-complete': handleUploadComplete,
  'POST /api/requests/{requestId}/send-links': handleSendLinks,
};

export async function handler(
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> {
  const routeKey = event.routeKey;
  const requestId = event.requestContext?.requestId;

  // The authorizer already ran, but we check the claims again.
  const sub = event.requestContext?.authorizer?.jwt?.claims?.sub;
  if (!sub) {
    return jsonResponse(401, { message: 'Unauthorized' });
  }

  const route = ROUTES[routeKey];
  if (!route) {
    return jsonResponse(404, { message: 'Not found' });
  }

  try {
    // The owner comes only from the verified token, never from the request.
    const account = await findAccountBySub(String(sub));
    if (!account) {
      logWarn('api.handler.noAccount', { routeKey, apiRequestId: requestId });
      return jsonResponse(403, { message: 'No provider account is linked to this sign-in' });
    }
    return await route(event, account.account_id);
  } catch (error) {
    if (error instanceof HttpError) {
      return errorResponse(error);
    }
    logError('api.handler', error, { routeKey, apiRequestId: requestId });
    return jsonResponse(500, { message: 'Internal server error' });
  } finally {
    logInfo('api.handler', { routeKey, apiRequestId: requestId });
  }
}
