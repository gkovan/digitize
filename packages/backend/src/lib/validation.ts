/** Input validation and parsing for the staff API. */

import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { badRequest, HttpError } from './http.js';
import { MEDIA_FORM_FACTORS, type MediaFormFactor } from './types.js';

const MAX_BODY_BYTES = 16 * 1024; // 16 KiB
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_ALLOWED_RE = /^[0-9 +()\-.]+$/;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Parses the request body into a plain object, enforcing the size and shape rules. */
export function parseJsonBody(event: APIGatewayProxyEventV2): Record<string, unknown> {
  let raw = event.body ?? '';
  if (event.isBase64Encoded && raw !== '') {
    raw = Buffer.from(raw, 'base64').toString('utf-8');
  }
  if (raw.trim() === '') {
    return {};
  }
  if (Buffer.byteLength(raw, 'utf-8') > MAX_BODY_BYTES) {
    throw new HttpError(413, 'Request body is too large');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw badRequest('Request body must be valid JSON', 'body');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw badRequest('Request body must be a JSON object', 'body');
  }
  return parsed as Record<string, unknown>;
}

/** Validates that a path parameter is a UUID, throwing a 400 naming the parameter. */
export function requireUuid(value: string | undefined, paramName: string): string {
  if (value === undefined || !UUID_RE.test(value)) {
    throw badRequest(`${paramName} must be a UUID`, paramName);
  }
  return value;
}

interface FieldRule {
  key: string;
  label: string;
  required: boolean;
  maxLength: number;
  allowControlChars?: boolean;
  check?: (value: string) => string | undefined;
}

/** A value that is missing, null or only whitespace counts as absent. */
function presentString(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') return undefined;
  return value;
}

export interface CustomerInput {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  mailing_address?: string;
}

const CUSTOMER_RULES: FieldRule[] = [
  { key: 'first_name', label: 'First name', required: true, maxLength: 100 },
  { key: 'last_name', label: 'Last name', required: true, maxLength: 100 },
  {
    key: 'email',
    label: 'Email',
    required: true,
    maxLength: 254,
    check: (v) => (EMAIL_RE.test(v) ? undefined : 'Email is not a valid email address'),
  },
  {
    key: 'phone_number',
    label: 'Phone number',
    required: true,
    maxLength: 30,
    check: (v) => {
      if (v.length < 7 || v.length > 30) {
        return 'Phone number must be between 7 and 30 characters';
      }
      if (!PHONE_ALLOWED_RE.test(v)) {
        return 'Phone number may contain only digits, spaces and + ( ) - .';
      }
      return undefined;
    },
  },
  {
    key: 'mailing_address',
    label: 'Mailing address',
    required: false,
    maxLength: 500,
    allowControlChars: true,
  },
];

/**
 * Validates a customer create body. Text fields are trimmed. Validation stops
 * at the first failing field, in rule order.
 */
export function validateCustomerInput(body: Record<string, unknown>): CustomerInput {
  const result: Partial<CustomerInput> = {};
  for (const rule of CUSTOMER_RULES) {
    const rawValue = body[rule.key];
    // A non-string that is present (and not null) is a type error.
    if (
      rawValue !== undefined &&
      rawValue !== null &&
      typeof rawValue !== 'string'
    ) {
      throw badRequest(`${rule.label} must be text`, rule.key);
    }
    const present = presentString(rawValue);
    const trimmed = present?.trim() ?? '';
    const isAbsent = trimmed === '';

    if (isAbsent) {
      if (rule.required) {
        throw badRequest(`${rule.label} is required`, rule.key);
      }
      continue; // optional + absent: leave out
    }

    if (trimmed.length > rule.maxLength) {
      throw badRequest(
        `${rule.label} must be at most ${rule.maxLength} characters`,
        rule.key,
      );
    }
    if (!rule.allowControlChars && CONTROL_CHARS_RE.test(trimmed)) {
      throw badRequest(`${rule.label} must not contain control characters`, rule.key);
    }
    if (rule.check) {
      const problem = rule.check(trimmed);
      if (problem) {
        throw badRequest(problem, rule.key);
      }
    }
    (result as Record<string, string>)[rule.key] = trimmed;
  }
  return result as CustomerInput;
}

/** Validates the media form factor for a new item (exact, case-sensitive match). */
export function validateMediaFormFactor(body: Record<string, unknown>): MediaFormFactor {
  const value = body['media_form_factor'];
  if (typeof value === 'string' && (MEDIA_FORM_FACTORS as readonly string[]).includes(value)) {
    return value as MediaFormFactor;
  }
  throw badRequest(
    `Media form factor must be one of ${MEDIA_FORM_FACTORS.join(', ')}`,
    'media_form_factor',
  );
}

/**
 * Cleans a client-supplied file name: strips any directory part, removes
 * control characters and trims. Rejects empty/`.`/`..`/over-long names.
 */
export function cleanFileName(body: Record<string, unknown>): string {
  const raw = body['file_name'];
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw badRequest('File name is required', 'file_name');
  }
  // Remove everything up to the last slash or backslash.
  const afterDir = raw.replace(/^.*[/\\]/, '');
  const noControl = afterDir.replace(CONTROL_CHARS_RE, '');
  const trimmed = noControl.trim();
  if (trimmed === '' || trimmed === '.' || trimmed === '..') {
    throw badRequest('File name is required', 'file_name');
  }
  if (trimmed.length > 200) {
    throw badRequest('File name must be at most 200 characters', 'file_name');
  }
  return trimmed;
}
