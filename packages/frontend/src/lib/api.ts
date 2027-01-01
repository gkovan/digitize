import { useAuth } from 'react-oidc-context';
import { useMemo } from 'react';
import { useConfig } from './config';
import { expireSession } from './session';
import type {
  Customer,
  CustomerInput,
  Item,
  MediaFormFactor,
  SendLinksResult,
  ServiceRequest,
  UploadUrlResult,
} from './types';

/** An error from the API client, carrying the HTTP status and optional field. */
export class ApiError extends Error {
  readonly status: number;
  readonly field?: string;
  constructor(status: number, message: string, field?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.field = field;
  }
}

export interface ApiClient {
  listCustomers(): Promise<{ customers: Customer[] }>;
  createCustomer(input: CustomerInput): Promise<Customer>;
  getCustomer(id: string): Promise<{ customer: Customer; requests: ServiceRequest[] }>;
  createRequest(customerId: string): Promise<ServiceRequest>;
  getRequest(
    id: string,
  ): Promise<{ request: ServiceRequest; customer?: Customer; items: Item[] }>;
  addItem(requestId: string, factor: MediaFormFactor): Promise<Item>;
  getUploadUrl(itemId: string, fileName: string): Promise<UploadUrlResult>;
  completeUpload(itemId: string, fileName: string): Promise<Item>;
  sendLinks(requestId: string): Promise<SendLinksResult>;
}

const EXPIRED_MESSAGE = 'Your sign-in expired. Please sign in again.';

interface SessionCheck {
  isExpired(): boolean;
  expire(): void;
}

function makeClient(
  apiUrl: string,
  accessToken: string | undefined,
  session: SessionCheck,
): ApiClient {
  async function call<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<T> {
    if (session.isExpired()) {
      session.expire();
      throw new ApiError(401, EXPIRED_MESSAGE);
    }
    if (!accessToken) {
      throw new ApiError(401, 'You are signed out. Please sign in again.');
    }
    const headers: Record<string, string> = {
      authorization: `Bearer ${accessToken}`,
    };
    if (body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    let response: Response;
    try {
      response = await fetch(`${apiUrl}${path}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new ApiError(0, `Network error: ${reason}`);
    }
    if (response.status === 401) {
      session.expire();
    }
    if (!response.ok) {
      let message = `Request failed (HTTP ${response.status})`;
      let field: string | undefined;
      try {
        const data = (await response.json()) as { message?: string; field?: string };
        if (typeof data.message === 'string') message = data.message;
        if (typeof data.field === 'string') field = data.field;
      } catch {
        // keep the default message
      }
      throw new ApiError(response.status, message, field);
    }
    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  const enc = encodeURIComponent;

  return {
    listCustomers: () => call('GET', '/api/customers'),
    createCustomer: (input) => call('POST', '/api/customers', input),
    getCustomer: (id) => call('GET', `/api/customers/${enc(id)}`),
    createRequest: (customerId) =>
      call('POST', `/api/customers/${enc(customerId)}/requests`),
    getRequest: (id) => call('GET', `/api/requests/${enc(id)}`),
    addItem: (requestId, factor) =>
      call('POST', `/api/requests/${enc(requestId)}/items`, { media_form_factor: factor }),
    getUploadUrl: (itemId, fileName) =>
      call('POST', `/api/items/${enc(itemId)}/upload-url`, { file_name: fileName }),
    completeUpload: (itemId, fileName) =>
      call('POST', `/api/items/${enc(itemId)}/upload-complete`, { file_name: fileName }),
    sendLinks: (requestId) => call('POST', `/api/requests/${enc(requestId)}/send-links`),
  };
}

/** Returns an API client bound to the signed-in user's access token. */
export function useApi(): ApiClient {
  const config = useConfig();
  const auth = useAuth();
  const { user, removeUser } = auth;
  const accessToken = user?.access_token;
  return useMemo(
    () =>
      makeClient(config.apiUrl, accessToken, {
        // `expired` is a getter, so this is evaluated at the time of each call.
        isExpired: () => user?.expired === true,
        expire: () => expireSession(removeUser, config),
      }),
    [config, accessToken, user, removeUser],
  );
}
