import type {
  APIGatewayProxyEventV2WithJWTAuthorizer,
  APIGatewayProxyStructuredResultV2,
} from 'aws-lambda';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../handlers/api.js';
import { sendPlainTextEmail } from '../lib/email.js';
import * as repo from '../lib/repo.js';
import { presignUpload } from '../lib/storage.js';
import type { Customer, Item, ServiceRequest } from '../lib/types.js';

vi.mock('../lib/repo.js');
vi.mock('../lib/email.js');
vi.mock('../lib/storage.js');

const CUSTOMER_ID = '11111111-1111-4111-8111-111111111111';
const REQUEST_ID = '22222222-2222-4222-8222-222222222222';
const ITEM_ID = '33333333-3333-4333-8333-333333333333';

/** Login `sub` to account ID. Kept distinct so a `sub` used as an owner fails. */
const LOGINS: Record<string, string> = {
  'sub-a': 'provider-a',
  'sub-b': 'provider-b',
};

const customer: Customer = {
  customer_id: CUSTOMER_ID,
  first_name: 'Cara',
  last_name: 'Client',
  email: 'cara@example.com',
  phone_number: '555-0100',
  created_at: '2025-01-01T00:00:00.000Z',
  owner_id: 'provider-a',
};
const request: ServiceRequest = {
  service_request_id: REQUEST_ID,
  customer_id: CUSTOMER_ID,
  date: '2025-01-02T00:00:00.000Z',
  status: 'Received',
};
const item: Item = {
  item_id: ITEM_ID,
  service_request_id: REQUEST_ID,
  media_form_factor: 'VHS',
  downloaded_by_customer: false,
};

async function call(
  sub: string,
  routeKey: string,
  pathParameters: Record<string, string> = {},
  body?: unknown,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const out = (await handler({
    routeKey,
    pathParameters,
    body: body === undefined ? undefined : JSON.stringify(body),
    requestContext: { requestId: 'req', authorizer: { jwt: { claims: { sub } } } },
  } as unknown as APIGatewayProxyEventV2WithJWTAuthorizer)) as APIGatewayProxyStructuredResultV2;
  return { status: out.statusCode!, body: JSON.parse(out.body!) };
}

const ID_ROUTES: Array<{
  routeKey: string;
  params: Record<string, string>;
  body?: unknown;
  message: string;
}> = [
  {
    routeKey: 'GET /api/customers/{customerId}',
    params: { customerId: CUSTOMER_ID },
    body: undefined,
    message: 'Customer not found',
  },
  {
    routeKey: 'POST /api/customers/{customerId}/requests',
    params: { customerId: CUSTOMER_ID },
    body: undefined,
    message: 'Customer not found',
  },
  {
    routeKey: 'GET /api/requests/{requestId}',
    params: { requestId: REQUEST_ID },
    body: undefined,
    message: 'Service request not found',
  },
  {
    routeKey: 'POST /api/requests/{requestId}/items',
    params: { requestId: REQUEST_ID },
    body: { media_form_factor: 'VHS' },
    message: 'Service request not found',
  },
  {
    routeKey: 'POST /api/items/{itemId}/upload-url',
    params: { itemId: ITEM_ID },
    body: { file_name: 'tape.mp4' },
    message: 'Item not found',
  },
  {
    routeKey: 'POST /api/items/{itemId}/upload-complete',
    params: { itemId: ITEM_ID },
    body: { file_name: 'tape.mp4' },
    message: 'Item not found',
  },
  {
    routeKey: 'POST /api/requests/{requestId}/send-links',
    params: { requestId: REQUEST_ID },
    body: undefined,
    message: 'Service request not found',
  },
];

function expectNothingChanged(): void {
  for (const write of [
    repo.putCustomer,
    repo.putRequest,
    repo.putItem,
    repo.putLink,
    repo.setItemFile,
    repo.setRequestStatus,
    presignUpload,
    sendPlainTextEmail,
  ]) {
    expect(write).not.toHaveBeenCalled();
  }
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(repo.findAccountBySub).mockImplementation(async (sub) =>
    LOGINS[sub] ? { account_id: LOGINS[sub], cognito_sub: sub } : undefined,
  );
  vi.mocked(repo.getCustomer).mockResolvedValue(customer);
  vi.mocked(repo.getRequest).mockResolvedValue(request);
  vi.mocked(repo.getItem).mockResolvedValue(item);
  vi.mocked(repo.listRequestsByCustomer).mockResolvedValue([request]);
  vi.mocked(repo.listItemsByRequest).mockResolvedValue([item]);
});

describe.each(ID_ROUTES)('$routeKey (FR2.3)', ({ routeKey, params, body, message }) => {
  it("refuses another provider's ID like an unknown ID and changes nothing", async () => {
    const refused = await call('sub-b', routeKey, params, body);

    vi.mocked(repo.getCustomer).mockResolvedValue(undefined);
    vi.mocked(repo.getRequest).mockResolvedValue(undefined);
    vi.mocked(repo.getItem).mockResolvedValue(undefined);
    const unknown = await call('sub-b', routeKey, params, body);

    expect(refused).toEqual({ status: 404, body: { message } });
    expect(refused).toEqual(unknown);
    expectNothingChanged();
  });

  it('refuses a record with no owner', async () => {
    const { owner_id: _ownerId, ...ownerless } = customer;
    vi.mocked(repo.getCustomer).mockResolvedValue(ownerless);

    expect(await call('sub-a', routeKey, params, body)).toEqual({
      status: 404,
      body: { message },
    });
    expectNothingChanged();
  });
});

describe('provider accounts (FR2.1, NFR1)', () => {
  it('refuses a login with no single account on every route', async () => {
    const routes = [
      { routeKey: 'GET /api/customers', params: {}, body: undefined },
      { routeKey: 'POST /api/customers', params: {}, body: {} },
      ...ID_ROUTES,
    ];

    for (const { routeKey, params, body } of routes) {
      expect(await call('sub-unlinked', routeKey, params, body)).toEqual({
        status: 403,
        body: { message: 'No provider account is linked to this sign-in' },
      });
    }
    expect(repo.getCustomer).not.toHaveBeenCalled();
    expect(repo.listCustomersByOwner).not.toHaveBeenCalled();
    expectNothingChanged();
  });

  it('keeps the customers of an account re-linked to a new login', async () => {
    vi.mocked(repo.findAccountBySub).mockImplementation(async (sub) =>
      sub === 'sub-a-new' ? { account_id: 'provider-a', cognito_sub: sub } : undefined,
    );

    const relinked = await call('sub-a-new', 'GET /api/customers/{customerId}', {
      customerId: CUSTOMER_ID,
    });
    const replaced = await call('sub-a', 'GET /api/customers/{customerId}', {
      customerId: CUSTOMER_ID,
    });

    expect(relinked.status).toBe(200);
    expect(replaced.status).toBe(403);
  });
});

describe('ownership of customers', () => {
  it('lets the owner read their record, without owner_id in the response (NFR2)', async () => {
    const out = await call('sub-a', 'GET /api/requests/{requestId}', {
      requestId: REQUEST_ID,
    });

    expect(out.status).toBe(200);
    expect(out.body.customer).toMatchObject({ customer_id: CUSTOMER_ID });
    expect(out.body.customer).not.toHaveProperty('owner_id');
  });

  it("lists only the signed-in provider's customers (FR2.2)", async () => {
    vi.mocked(repo.listCustomersByOwner).mockImplementation(async (ownerId) =>
      [customer].filter((c) => c.owner_id === ownerId),
    );

    const own = await call('sub-a', 'GET /api/customers');
    const other = await call('sub-b', 'GET /api/customers');

    expect(own.body.customers).toHaveLength(1);
    expect((own.body.customers as object[])[0]).not.toHaveProperty('owner_id');
    expect(other.body.customers).toEqual([]);
    expect(repo.listCustomersByOwner).toHaveBeenLastCalledWith('provider-b');
  });

  it('takes the owner from the token, not the body (FR2.1, NFR1)', async () => {
    const out = await call('sub-a', 'POST /api/customers', {}, {
      first_name: 'Cara',
      last_name: 'Client',
      email: 'cara@example.com',
      phone_number: '555-0100',
      owner_id: 'provider-b',
    });

    expect(out.status).toBe(201);
    expect(out.body).not.toHaveProperty('owner_id');
    expect(repo.putCustomer).toHaveBeenCalledWith(
      expect.objectContaining({ owner_id: 'provider-a' }),
    );
  });
});
