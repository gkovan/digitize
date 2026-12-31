/**
 * Loads a record for one provider. Ownership lives on the customer, so requests
 * and items are followed up the chain to it.
 *
 * A missing record, a broken chain, an ownerless customer and another
 * provider's customer all throw the same 404 as an unknown ID.
 */

import { notFound } from './http.js';
import { getCustomer, getItem, getRequest } from './repo.js';
import type { Customer, Item, ServiceRequest } from './types.js';

async function findOwnedCustomer(
  customerId: string,
  ownerId: string,
): Promise<Customer | undefined> {
  const customer = await getCustomer(customerId);
  return customer?.owner_id === ownerId ? customer : undefined;
}

export async function loadOwnedCustomer(customerId: string, ownerId: string): Promise<Customer> {
  const customer = await findOwnedCustomer(customerId, ownerId);
  if (!customer) {
    throw notFound('Customer not found');
  }
  return customer;
}

export async function loadOwnedRequest(
  requestId: string,
  ownerId: string,
): Promise<{ request: ServiceRequest; customer: Customer }> {
  const request = await getRequest(requestId);
  const customer = request && (await findOwnedCustomer(request.customer_id, ownerId));
  if (!request || !customer) {
    throw notFound('Service request not found');
  }
  return { request, customer };
}

export async function loadOwnedItem(
  itemId: string,
  ownerId: string,
): Promise<{ item: Item; request: ServiceRequest; customer: Customer }> {
  const item = await getItem(itemId);
  const request = item && (await getRequest(item.service_request_id));
  const customer = request && (await findOwnedCustomer(request.customer_id, ownerId));
  if (!item || !request || !customer) {
    throw notFound('Item not found');
  }
  return { item, request, customer };
}
