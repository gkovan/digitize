/** Types for create-account.mjs, so its tests typecheck. */

export interface AccountOptions {
  userPoolId: string;
  tableName: string;
  email: string;
  accountId?: string;
}

export interface AccountClients {
  cognito: { send(command: any): Promise<any> };
  ddb: { send(command: any): Promise<any> };
  newId?: () => string;
}

export interface AccountResult {
  action: 'created' | 'relinked' | 'unchanged';
  accountId: string;
  sub: string;
  loginCreated: boolean;
}

export function createAccount(
  clients: AccountClients,
  options: AccountOptions,
): Promise<AccountResult>;

export function parseOptions(
  argv: string[],
  env?: Record<string, string | undefined>,
): AccountOptions;
