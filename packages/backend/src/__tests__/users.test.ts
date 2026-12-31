import { CognitoIdentityProviderClient } from '@aws-sdk/client-cognito-identity-provider';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getUserEmail } from '../lib/users.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('getUserEmail (FR3.1)', () => {
  it("returns the email attribute of the provider's account", async () => {
    vi.stubEnv('USER_POOL_ID', 'us-east-1_pool');
    const send = vi.spyOn(
      CognitoIdentityProviderClient.prototype,
      'send',
    ) as unknown as ReturnType<typeof vi.fn>;
    send.mockResolvedValue({
      UserAttributes: [
        { Name: 'sub', Value: 'provider-a' },
        { Name: 'email', Value: 'a@example.com' },
      ],
    });

    await expect(getUserEmail('provider-a')).resolves.toBe('a@example.com');
    expect(send.mock.calls[0]![0].input).toEqual({
      UserPoolId: 'us-east-1_pool',
      Username: 'provider-a',
    });
  });
});
