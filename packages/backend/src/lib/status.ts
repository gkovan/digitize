/** Request-status recalculation from an item list. */

import type { Item, RequestStatus } from './types.js';

/**
 * Computes the status for a request that has had links sent.
 *
 * `Downloaded` when every item with a file has been downloaded; otherwise
 * `Ready`. Items without a file are ignored. When no item has a file, the
 * caller should not have reached this point, but we return `Ready` to stay safe.
 */
export function statusAfterSendLinks(items: Item[]): RequestStatus {
  const withFile = items.filter((i) => i.s3_key);
  if (withFile.length === 0) {
    return 'Ready';
  }
  const allDownloaded = withFile.every((i) => i.downloaded_by_customer === true);
  return allDownloaded ? 'Downloaded' : 'Ready';
}

/**
 * Whether every item with a file has been downloaded. Used by the download
 * route to decide if the request should become `Downloaded`.
 */
export function allFilesDownloaded(items: Item[]): boolean {
  const withFile = items.filter((i) => i.s3_key);
  return withFile.length > 0 && withFile.every((i) => i.downloaded_by_customer === true);
}
