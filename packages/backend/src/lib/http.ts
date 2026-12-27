/** HTTP response helpers for the JSON staff API. */

import type { APIGatewayProxyResultV2 } from 'aws-lambda';

export const JSON_HEADERS: Record<string, string> = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
};

export interface ErrorBody {
  message: string;
  field?: string;
}

/** An error carrying an HTTP status, surfaced to the client as a JSON error body. */
export class HttpError extends Error {
  readonly status: number;
  readonly field?: string;

  constructor(status: number, message: string, field?: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.field = field;
  }
}

export function badRequest(message: string, field?: string): HttpError {
  return new HttpError(400, message, field);
}

export function notFound(message: string): HttpError {
  return new HttpError(404, message);
}

export function conflict(message: string): HttpError {
  return new HttpError(409, message);
}

export function badGateway(message: string): HttpError {
  return new HttpError(502, message);
}

export function jsonResponse(
  statusCode: number,
  body: unknown,
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: JSON_HEADERS,
    body: JSON.stringify(body),
  };
}

export function errorResponse(error: HttpError): APIGatewayProxyResultV2 {
  const body: ErrorBody = { message: error.message };
  if (error.field !== undefined) {
    body.field = error.field;
  }
  return jsonResponse(error.status, body);
}
