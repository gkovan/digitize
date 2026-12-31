import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { handler } from '../handlers/download.js';
import { sendPlainTextEmail } from '../lib/email.js';
import * as repo from '../lib/repo.js';
import { presignDownload } from '../lib/storage.js';
import type { Customer, Item } from '../lib/types.js';
import { getUserEmail } from '../lib/users.js';

vi.mock('../lib/repo.js');
vi.mock('../lib/email.js');
vi.mock('../lib/storage.js');
vi.mock('../lib/users.js');

const TOKEN = 'a'.repeat(43);
const BUCKET = 'digitize-files-test';

const customer: Customer = {
  customer_id: '11111111-1111-4111-8111-111111111111',
  first_name: 'Cara',
  last_name: 'Client',
  email: 'cara@example.com',
  phone_number: '555-0100',
  created_at: '2025-01-01T00:00:00.000Z',
  owner_id: 'provider-a',
};
const item: Item = {
  item_id: '33333333-3333-4333-8333-333333333333',
  service_request_id: '22222222-2222-4222-8222-222222222222',
  media_form_factor: 'VHS',
  downloaded_by_customer: false,
  s3_bucket: BUCKET,
  s3_key: 'folder/tape.mp4',
};

const EMAILS: Record<string, string> = {
  'sub-a': 'a@example.com',
  'sub-b': 'b@example.com',
};

async function download(): Promise<APIGatewayProxyStructuredResultV2> {
  return (await handler({
    pathParameters: { token: TOKEN },
  } as unknown as APIGatewayProxyEventV2)) as APIGatewayProxyStructuredResultV2;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv('FILES_BUCKET', BUCKET);
  vi.stubEnv('SENDER_EMAIL', 'sender@example.com');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.mocked(repo.getLink).mockResolvedValue({
    token: TOKEN,
    item_id: item.item_id,
    expires_at: new Date(Date.now() + 60_000).toISOString(),
    ttl_epoch: 0,
  });
  vi.mocked(repo.getItem).mockResolvedValue(item);
  vi.mocked(repo.markItemDownloaded).mockResolvedValue(true);
  vi.mocked(repo.getRequest).mockResolvedValue({
    service_request_id: item.service_request_id,
    customer_id: customer.customer_id,
    date: '2025-01-02T00:00:00.000Z',
    status: 'Ready',
  });
  vi.mocked(repo.getCustomer).mockResolvedValue(customer);
  vi.mocked(repo.getAccount).mockResolvedValue({
    account_id: 'provider-a',
    cognito_sub: 'sub-a',
  });
  vi.mocked(repo.listItemsByRequest).mockResolvedValue([item]);
  vi.mocked(presignDownload).mockResolvedValue('https://files.example.com/signed');
  vi.mocked(sendPlainTextEmail).mockResolvedValue(true);
  vi.mocked(getUserEmail).mockImplementation(async (sub) => EMAILS[sub]);
});

describe('first-download notice (FR3.1, FR3.2)', () => {
  it("goes to the owning provider's address and no other", async () => {
    const out = await download();

    expect(out.statusCode).toBe(302);
    expect(getUserEmail).toHaveBeenCalledOnce();
    expect(repo.getAccount).toHaveBeenCalledWith('provider-a');
    expect(getUserEmail).toHaveBeenCalledWith('sub-a');
    expect(sendPlainTextEmail).toHaveBeenCalledOnce();
    expect(sendPlainTextEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'a@example.com' }),
    );
  });

  it('goes to the new login after the account is re-linked', async () => {
    vi.mocked(repo.getAccount).mockResolvedValue({
      account_id: 'provider-a',
      cognito_sub: 'sub-a-new',
    });
    vi.mocked(getUserEmail).mockImplementation(async (sub) =>
      sub === 'sub-a-new' ? 'new-a@example.com' : undefined,
    );

    await download();

    expect(sendPlainTextEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'new-a@example.com' }),
    );
  });

  it('is not sent when the owner account does not exist', async () => {
    vi.mocked(repo.getAccount).mockResolvedValue(undefined);

    const out = await download();

    expect(out.statusCode).toBe(302);
    expect(getUserEmail).not.toHaveBeenCalled();
    expect(sendPlainTextEmail).not.toHaveBeenCalled();
  });

  it('is not sent for an ownerless record', async () => {
    const { owner_id: _ownerId, ...ownerless } = customer;
    vi.mocked(repo.getCustomer).mockResolvedValue(ownerless);

    const out = await download();

    expect(out.statusCode).toBe(302);
    expect(getUserEmail).not.toHaveBeenCalled();
    expect(sendPlainTextEmail).not.toHaveBeenCalled();
  });

  it('does not stop the download when the provider lookup fails', async () => {
    vi.mocked(getUserEmail).mockRejectedValue(new Error('UserNotFoundException'));

    const out = await download();

    expect(out.statusCode).toBe(302);
    expect(out.headers?.location).toBe('https://files.example.com/signed');
    expect(sendPlainTextEmail).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(
      expect.stringContaining('download.notifyProvider'),
    );
  });
});
