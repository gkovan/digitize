import { describe, expect, it } from 'vitest';
import { allFilesDownloaded, statusAfterSendLinks } from '../lib/status.js';
import type { Item } from '../lib/types.js';

function item(partial: Partial<Item>): Item {
  return {
    item_id: 'i',
    service_request_id: 'r',
    media_form_factor: 'VHS',
    downloaded_by_customer: false,
    ...partial,
  };
}

describe('statusAfterSendLinks', () => {
  it('is Ready when a file is not yet downloaded', () => {
    const items = [item({ s3_key: 'k', downloaded_by_customer: false })];
    expect(statusAfterSendLinks(items)).toBe('Ready');
  });

  it('is Downloaded when every file is already downloaded', () => {
    const items = [
      item({ s3_key: 'k1', downloaded_by_customer: true }),
      item({ s3_key: 'k2', downloaded_by_customer: true }),
    ];
    expect(statusAfterSendLinks(items)).toBe('Downloaded');
  });

  it('ignores items without a file', () => {
    const items = [
      item({ s3_key: 'k1', downloaded_by_customer: true }),
      item({ downloaded_by_customer: false }),
    ];
    expect(statusAfterSendLinks(items)).toBe('Downloaded');
  });
});

describe('allFilesDownloaded', () => {
  it('is false when no item has a file', () => {
    expect(allFilesDownloaded([item({})])).toBe(false);
  });
  it('is true when all files downloaded', () => {
    expect(allFilesDownloaded([item({ s3_key: 'k', downloaded_by_customer: true })])).toBe(true);
  });
  it('is false when one file remains', () => {
    const items = [
      item({ s3_key: 'k1', downloaded_by_customer: true }),
      item({ s3_key: 'k2', downloaded_by_customer: false }),
    ];
    expect(allFilesDownloaded(items)).toBe(false);
  });
});
