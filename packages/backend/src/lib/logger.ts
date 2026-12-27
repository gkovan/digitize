/**
 * Structured JSON logging to CloudWatch Logs.
 *
 * Each line is `{"level","operation",...}`. Errors include `errorName` and
 * `errorMessage`. Link tokens and file contents are never logged.
 */

type Level = 'info' | 'warn' | 'error';

type Fields = Record<string, unknown>;

function write(level: Level, operation: string, fields: Fields = {}): void {
  const line = { level, operation, ...fields };
  const text = JSON.stringify(line);
  if (level === 'error') {
    console.error(text);
  } else if (level === 'warn') {
    console.warn(text);
  } else {
    console.log(text);
  }
}

export function logInfo(operation: string, fields: Fields = {}): void {
  write('info', operation, fields);
}

export function logWarn(operation: string, fields: Fields = {}): void {
  write('warn', operation, fields);
}

/** Logs an error with the error's name and message attached. */
export function logError(operation: string, error: unknown, fields: Fields = {}): void {
  const errorName = error instanceof Error ? error.name : 'Error';
  const errorMessage = error instanceof Error ? error.message : String(error);
  write('error', operation, { ...fields, errorName, errorMessage });
}
