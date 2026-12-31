/** DynamoDB access for the five tables, via the DocumentClient. */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { tableNames } from './config.js';
import { logInfo, logWarn } from './logger.js';
import type {
  Account,
  Customer,
  DownloadLink,
  Item,
  RequestStatus,
  ServiceRequest,
} from './types.js';

const baseClient = new DynamoDBClient({});
const doc = DynamoDBDocumentClient.from(baseClient, {
  marshallOptions: { removeUndefinedValues: true },
});

// ---- Accounts (read only) ---------------------------------------------------

export async function getAccount(accountId: string): Promise<Account | undefined> {
  const out = await doc.send(
    new GetCommand({
      TableName: tableNames().account,
      Key: { account_id: accountId },
    }),
  );
  return out.Item as Account | undefined;
}

/** The one account linked to this login. Undefined when there is none or more than one. */
export async function findAccountBySub(sub: string): Promise<Account | undefined> {
  const out = await doc.send(
    new QueryCommand({
      TableName: tableNames().account,
      IndexName: 'cognito_sub-index',
      KeyConditionExpression: 'cognito_sub = :sub',
      ExpressionAttributeValues: { ':sub': sub },
    }),
  );
  const accounts = (out.Items ?? []) as Account[];
  if (accounts.length > 1) {
    logWarn('repo.findAccountBySub.ambiguous', {
      account_ids: accounts.map((account) => account.account_id),
    });
    return undefined;
  }
  return accounts[0];
}

// ---- Customers --------------------------------------------------------------

export async function putCustomer(customer: Customer): Promise<void> {
  logInfo('repo.putCustomer', { customer_id: customer.customer_id });
  await doc.send(
    new PutCommand({ TableName: tableNames().customer, Item: customer }),
  );
}

export async function getCustomer(customerId: string): Promise<Customer | undefined> {
  const out = await doc.send(
    new GetCommand({
      TableName: tableNames().customer,
      Key: { customer_id: customerId },
    }),
  );
  return out.Item as Customer | undefined;
}

/** One provider's customers, newest first by `created_at`, from the GSI (all pages). */
export async function listCustomersByOwner(ownerId: string): Promise<Customer[]> {
  const items: Customer[] = [];
  let lastKey: Record<string, unknown> | undefined;
  do {
    const out = await doc.send(
      new QueryCommand({
        TableName: tableNames().customer,
        IndexName: 'owner_id-index',
        KeyConditionExpression: 'owner_id = :oid',
        ExpressionAttributeValues: { ':oid': ownerId },
        ScanIndexForward: false,
        ExclusiveStartKey: lastKey,
      }),
    );
    for (const item of out.Items ?? []) {
      items.push(item as Customer);
    }
    lastKey = out.LastEvaluatedKey;
  } while (lastKey);
  return items;
}

// ---- Service requests -------------------------------------------------------

export async function putRequest(request: ServiceRequest): Promise<void> {
  logInfo('repo.putRequest', { service_request_id: request.service_request_id });
  await doc.send(
    new PutCommand({ TableName: tableNames().request, Item: request }),
  );
}

export async function getRequest(
  requestId: string,
): Promise<ServiceRequest | undefined> {
  const out = await doc.send(
    new GetCommand({
      TableName: tableNames().request,
      Key: { service_request_id: requestId },
    }),
  );
  return out.Item as ServiceRequest | undefined;
}

/** Service requests for a customer, newest first by `date`, from the GSI. */
export async function listRequestsByCustomer(
  customerId: string,
): Promise<ServiceRequest[]> {
  const out = await doc.send(
    new QueryCommand({
      TableName: tableNames().request,
      IndexName: 'customer_id-index',
      KeyConditionExpression: 'customer_id = :cid',
      ExpressionAttributeValues: { ':cid': customerId },
    }),
  );
  const items = (out.Items ?? []) as ServiceRequest[];
  items.sort((a, b) => b.date.localeCompare(a.date));
  return items;
}

export async function setRequestStatus(
  requestId: string,
  status: RequestStatus,
): Promise<void> {
  logInfo('repo.setRequestStatus', { service_request_id: requestId, status });
  await doc.send(
    new UpdateCommand({
      TableName: tableNames().request,
      Key: { service_request_id: requestId },
      UpdateExpression: 'SET #s = :s',
      ExpressionAttributeNames: { '#s': 'status' },
      ExpressionAttributeValues: { ':s': status },
    }),
  );
}

// ---- Items ------------------------------------------------------------------

export async function putItem(item: Item): Promise<void> {
  logInfo('repo.putItem', { item_id: item.item_id });
  await doc.send(new PutCommand({ TableName: tableNames().item, Item: item }));
}

export async function getItem(itemId: string): Promise<Item | undefined> {
  const out = await doc.send(
    new GetCommand({ TableName: tableNames().item, Key: { item_id: itemId } }),
  );
  return out.Item as Item | undefined;
}

/** Items for a request, from the eventually consistent GSI. */
export async function listItemsByRequest(requestId: string): Promise<Item[]> {
  const out = await doc.send(
    new QueryCommand({
      TableName: tableNames().item,
      IndexName: 'service_request_id-index',
      KeyConditionExpression: 'service_request_id = :rid',
      ExpressionAttributeValues: { ':rid': requestId },
    }),
  );
  return (out.Items ?? []) as Item[];
}

/** Saves the confirmed file location on an item. */
export async function setItemFile(
  itemId: string,
  s3Bucket: string,
  s3Key: string,
): Promise<void> {
  logInfo('repo.setItemFile', { item_id: itemId });
  await doc.send(
    new UpdateCommand({
      TableName: tableNames().item,
      Key: { item_id: itemId },
      UpdateExpression: 'SET s3_bucket = :b, s3_key = :k',
      ExpressionAttributeValues: { ':b': s3Bucket, ':k': s3Key },
    }),
  );
}

/**
 * Marks an item downloaded, but only the first time. Returns true when this
 * call performed the transition (the conditional update succeeded).
 */
export async function markItemDownloaded(
  itemId: string,
  when: string,
): Promise<boolean> {
  try {
    await doc.send(
      new UpdateCommand({
        TableName: tableNames().item,
        Key: { item_id: itemId },
        UpdateExpression:
          'SET downloaded_by_customer = :t, time_downloaded_by_customer = :when',
        ConditionExpression:
          'attribute_not_exists(downloaded_by_customer) OR downloaded_by_customer = :f',
        ExpressionAttributeValues: { ':t': true, ':f': false, ':when': when },
      }),
    );
    logInfo('repo.markItemDownloaded', { item_id: itemId, first: true });
    return true;
  } catch (error) {
    if (error instanceof Error && error.name === 'ConditionalCheckFailedException') {
      return false;
    }
    throw error;
  }
}

// ---- Download links ---------------------------------------------------------

export async function putLink(link: DownloadLink): Promise<void> {
  // The token is never logged.
  logInfo('repo.putLink', { item_id: link.item_id });
  await doc.send(new PutCommand({ TableName: tableNames().link, Item: link }));
}

export async function getLink(token: string): Promise<DownloadLink | undefined> {
  const out = await doc.send(
    new GetCommand({ TableName: tableNames().link, Key: { token } }),
  );
  return out.Item as DownloadLink | undefined;
}
