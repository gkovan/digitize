import { describe, expect, it } from 'vitest';
import { buildS3Key, fileNameFromKey, newLinkToken, utcDate } from '../lib/ids.js';

describe('newLinkToken', () => {
  it('is 43 url-safe base64 characters', () => {
    for (let i = 0; i < 20; i++) {
      const token = newLinkToken();
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    }
  });
});

describe('buildS3Key', () => {
  it('builds the documented key shape', () => {
    const key = buildS3Key({
      firstName: 'Jane',
      lastName: 'Doe',
      requestDate: '2026-12-26T14:30:00.000Z',
      itemId: 'item-1',
      fileName: 'wedding.mp4',
    });
    expect(key).toBe('Jane+Doe/2026-12-26/item-1--wedding.mp4');
  });

  it('cleans slashes and empty name parts become unknown', () => {
    const key = buildS3Key({
      firstName: '  ',
      lastName: 'a/b\\c',
      requestDate: 'bad-date',
      itemId: 'id',
      fileName: 'name.mp4',
    });
    expect(key).toBe('unknown+abc/unknown/id--name.mp4');
  });
});

describe('fileNameFromKey', () => {
  it('returns the part after the item id separator', () => {
    expect(fileNameFromKey('Jane+Doe/2026-12-26/item-1--wedding.mp4')).toBe('wedding.mp4');
  });
  it('falls back to download when empty', () => {
    expect(fileNameFromKey('a/b/')).toBe('download');
  });
});

describe('utcDate', () => {
  it('extracts the date', () => {
    expect(utcDate('2026-01-02T03:04:05.000Z')).toBe('2026-01-02');
  });
});
