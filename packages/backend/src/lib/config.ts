/**
 * Reads configuration from Lambda environment variables.
 *
 * A missing variable throws ConfigError on first use, which the handlers
 * surface as a 500. There are no credentials here: AWS access comes from
 * each Lambda's IAM execution role.
 */

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

/** Reads a required environment variable, throwing ConfigError when absent or empty. */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') {
    throw new ConfigError(`Missing required environment variable: ${name}`);
  }
  return value;
}

export interface TableNames {
  customer: string;
  request: string;
  item: string;
  link: string;
}

export function tableNames(): TableNames {
  return {
    customer: requireEnv('CUSTOMER_TABLE'),
    request: requireEnv('REQUEST_TABLE'),
    item: requireEnv('ITEM_TABLE'),
    link: requireEnv('LINK_TABLE'),
  };
}

export function filesBucket(): string {
  return requireEnv('FILES_BUCKET');
}

export function senderEmail(): string {
  return requireEnv('SENDER_EMAIL');
}

export function notifyEmail(): string {
  return requireEnv('NOTIFY_EMAIL');
}

/** Base URL of the download route, with any trailing slashes removed. */
export function linkBaseUrl(): string {
  return requireEnv('LINK_BASE_URL').replace(/\/+$/, '');
}
