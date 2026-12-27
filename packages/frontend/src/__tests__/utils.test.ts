import { describe, expect, it } from 'vitest';
import { formatUtc } from '@/lib/utils';

describe('formatUtc', () => {
  it('formats to YYYY-MM-DD HH:MM UTC', () => {
    expect(formatUtc('2026-12-26T14:30:45.000Z')).toBe('2026-12-26 14:30 UTC');
  });
  it('returns empty for undefined', () => {
    expect(formatUtc(undefined)).toBe('');
  });
  it('passes through an unparseable value', () => {
    expect(formatUtc('not-a-date')).toBe('not-a-date');
  });
});
