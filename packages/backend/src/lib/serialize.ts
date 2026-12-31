/** Shapes domain records into API JSON, omitting fields that have no value. */

import { fileNameFromKey } from './ids.js';
import type { Customer, Item, ServiceRequest } from './types.js';

/** Drops keys whose value is undefined, so they are left out of the JSON. */
function compact(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined && value !== null) {
      out[key] = value;
    }
  }
  return out;
}

/** The owner is internal and is never returned (NFR2). */
export function serializeCustomer(customer: Customer): Record<string, unknown> {
  const { owner_id: _ownerId, ...visible } = customer;
  return compact(visible as Record<string, unknown>);
}

export function serializeRequest(request: ServiceRequest): Record<string, unknown> {
  return compact(request as unknown as Record<string, unknown>);
}

/** An item plus the computed `file_name` (omitted when there is no file). */
export function serializeItem(item: Item): Record<string, unknown> {
  const base: Record<string, unknown> = compact(item as unknown as Record<string, unknown>);
  if (item.s3_key) {
    base.file_name = fileNameFromKey(item.s3_key);
  }
  // downloaded_by_customer is a boolean that may legitimately be false.
  base.downloaded_by_customer = item.downloaded_by_customer === true;
  return base;
}
