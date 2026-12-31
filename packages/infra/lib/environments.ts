/**
 * Deployment environments, chosen with `-c env=dev|prod`.
 *
 * Both live in one AWS account. S3 bucket names are global, so every
 * environment except PROD adds a suffix to them.
 */

export interface DigitizeEnvironment {
  account: string;
  region: string;
  /** Appended to names that must be unique across regions. Empty for PROD. */
  nameSuffix: string;
}

const ACCOUNT = '185760548857';

export const ENVIRONMENTS: Record<string, DigitizeEnvironment> = {
  prod: { account: ACCOUNT, region: 'us-east-1', nameSuffix: '' },
  dev: { account: ACCOUNT, region: 'us-west-1', nameSuffix: '-dev' },
};

/**
 * Returns the named environment. With no name, returns the active credentials'
 * account and region (used for the local emulator), but refuses the account
 * above so that PROD and DEV are always chosen explicitly there.
 */
export function resolveEnvironment(
  name: string | undefined,
  active: { account?: string; region?: string },
): { account?: string; region?: string; nameSuffix: string } {
  if (name === undefined || name === '') {
    if (active.account === ACCOUNT) {
      throw new Error(`Choose an environment for account ${ACCOUNT}: pass -c env=dev or -c env=prod`);
    }
    return { account: active.account, region: active.region, nameSuffix: '' };
  }
  const key = name.toLowerCase();
  if (!Object.hasOwn(ENVIRONMENTS, key)) {
    throw new Error(`Unknown env "${name}": use -c env=dev or -c env=prod`);
  }
  return ENVIRONMENTS[key]!;
}
