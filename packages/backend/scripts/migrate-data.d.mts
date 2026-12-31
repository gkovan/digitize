/** Types for migrate-data.mjs, so its tests typecheck. */

export interface MigrateOptions {
  accountId: string;
  customerTable: string;
  accountTable: string;
  apply: boolean;
}

export interface MigrateResult {
  total: number;
  alreadyOwned: number;
  toAssign: number;
  assigned: number;
  missingCreatedAt: string[];
}

export function migrateData(
  clients: { ddb: { send(command: any): Promise<any> } },
  options: MigrateOptions,
): Promise<MigrateResult>;

export function parseOptions(
  argv: string[],
  env?: Record<string, string | undefined>,
): MigrateOptions;
