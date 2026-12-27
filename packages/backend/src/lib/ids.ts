/** Identifier and token generation, plus S3 key construction and file-name derivation. */

import { randomBytes, randomUUID } from 'node:crypto';

/** A control-character matcher (kept local to avoid a cross-module regex import). */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/g;

export function newUuid(): string {
  return randomUUID();
}

/** A new download-link token: 32 random bytes, base64url, 43 characters. */
export function newLinkToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Cleans one component of an S3 key path. Empty parts become `unknown`. */
function cleanKeyPart(part: string): string {
  const cleaned = part
    .replace(/[/\\]/g, '')
    .replace(CONTROL_CHARS_RE, '')
    .trim();
  return cleaned === '' ? 'unknown' : cleaned;
}

/** The UTC date portion (YYYY-MM-DD) of an ISO-8601 timestamp. */
export function utcDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return 'unknown';
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Builds the S3 key for an item's file:
 *   <first_name>+<last_name>/<YYYY-MM-DD request date UTC>/<itemId>--<file_name>
 */
export function buildS3Key(params: {
  firstName: string;
  lastName: string;
  requestDate: string;
  itemId: string;
  fileName: string;
}): string {
  const first = cleanKeyPart(params.firstName);
  const last = cleanKeyPart(params.lastName);
  const date = utcDate(params.requestDate);
  const name = cleanKeyPart(params.fileName);
  return `${first}+${last}/${date}/${params.itemId}--${name}`;
}

/** Derives the original file name from an S3 key (the part after `<itemId>--`). */
export function fileNameFromKey(s3Key: string): string {
  const lastSegment = s3Key.split('/').pop() ?? '';
  const sep = lastSegment.indexOf('--');
  const name = sep >= 0 ? lastSegment.slice(sep + 2) : lastSegment;
  return name === '' ? 'download' : name;
}
