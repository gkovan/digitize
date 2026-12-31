/** Provider accounts, read from the Cognito user pool. */

import {
  AdminGetUserCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';
import { userPoolId } from './config.js';

const cognito = new CognitoIdentityProviderClient({});

/**
 * The sign-in email of the provider with this `sub`, or undefined when the
 * account has none. Throws when the lookup fails (e.g. no such user).
 */
export async function getUserEmail(sub: string): Promise<string | undefined> {
  const out = await cognito.send(
    new AdminGetUserCommand({ UserPoolId: userPoolId(), Username: sub }),
  );
  return out.UserAttributes?.find((attribute) => attribute.Name === 'email')?.Value;
}
