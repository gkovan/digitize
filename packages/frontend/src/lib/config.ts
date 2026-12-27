import { createContext, useContext } from 'react';

export interface AppConfig {
  region: string;
  userPoolId: string;
  clientId: string;
  cognitoDomain: string;
  apiUrl: string;
}

const REQUIRED_KEYS: (keyof AppConfig)[] = [
  'region',
  'userPoolId',
  'clientId',
  'cognitoDomain',
  'apiUrl',
];

/**
 * Loads and validates /config.json. Trailing slashes are removed from the two
 * URL fields. Throws with a specific message when a key is missing or empty.
 */
export async function loadConfig(): Promise<AppConfig> {
  let response: Response;
  try {
    response = await fetch('/config.json', { cache: 'no-store' });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Could not load /config.json (${reason})`);
  }
  if (!response.ok) {
    throw new Error(`Could not load /config.json (HTTP ${response.status})`);
  }
  let data: Record<string, unknown>;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error('config.json is not valid JSON');
  }
  for (const key of REQUIRED_KEYS) {
    const value = data[key];
    if (typeof value !== 'string' || value.trim() === '') {
      throw new Error(`config.json is missing "${key}"`);
    }
  }
  const config = data as unknown as AppConfig;
  return {
    ...config,
    cognitoDomain: config.cognitoDomain.replace(/\/+$/, ''),
    apiUrl: config.apiUrl.replace(/\/+$/, ''),
  };
}

export const ConfigContext = createContext<AppConfig | null>(null);

export function useConfig(): AppConfig {
  const config = useContext(ConfigContext);
  if (!config) {
    throw new Error('useConfig must be used inside ConfigContext');
  }
  return config;
}
