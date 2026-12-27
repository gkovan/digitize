import { describe, expect, it } from 'vitest';
import { HttpError } from '../lib/http.js';
import {
  cleanFileName,
  requireUuid,
  validateCustomerInput,
  validateMediaFormFactor,
} from '../lib/validation.js';

function expectHttp(fn: () => unknown, status: number, field?: string): HttpError {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(HttpError);
    const e = error as HttpError;
    expect(e.status).toBe(status);
    if (field !== undefined) expect(e.field).toBe(field);
    return e;
  }
  throw new Error('expected a thrown HttpError');
}

describe('validateCustomerInput', () => {
  it('accepts and trims a full valid customer', () => {
    const out = validateCustomerInput({
      first_name: '  Jane ',
      last_name: 'Doe',
      email: 'jane@example.com',
      phone_number: '(555) 123-4567',
      mailing_address: '  12 Main St  ',
    });
    expect(out).toEqual({
      first_name: 'Jane',
      last_name: 'Doe',
      email: 'jane@example.com',
      phone_number: '(555) 123-4567',
      mailing_address: '12 Main St',
    });
  });

  it('omits a blank mailing address', () => {
    const out = validateCustomerInput({
      first_name: 'A',
      last_name: 'B',
      email: 'a@b.co',
      phone_number: '5551234',
      mailing_address: '   ',
    });
    expect(out.mailing_address).toBeUndefined();
  });

  it('stops at the first failing field, in order', () => {
    expectHttp(
      () => validateCustomerInput({ email: 'nope', phone_number: 'x' }),
      400,
      'first_name',
    );
  });

  it('rejects an invalid email', () => {
    const e = expectHttp(
      () =>
        validateCustomerInput({
          first_name: 'A',
          last_name: 'B',
          email: 'not-an-email',
          phone_number: '5551234',
        }),
      400,
      'email',
    );
    expect(e.message).toBe('Email is not a valid email address');
  });

  it('rejects a bad phone number', () => {
    expectHttp(
      () =>
        validateCustomerInput({
          first_name: 'A',
          last_name: 'B',
          email: 'a@b.co',
          phone_number: 'abc123',
        }),
      400,
      'phone_number',
    );
  });

  it('rejects a non-string value with a type error', () => {
    const e = expectHttp(
      () => validateCustomerInput({ first_name: 42 }),
      400,
      'first_name',
    );
    expect(e.message).toBe('First name must be text');
  });
});

describe('validateMediaFormFactor', () => {
  it('accepts a known factor', () => {
    expect(validateMediaFormFactor({ media_form_factor: 'VHS' })).toBe('VHS');
  });
  it('is case-sensitive', () => {
    expectHttp(() => validateMediaFormFactor({ media_form_factor: 'vhs' }), 400, 'media_form_factor');
  });
  it('rejects a missing factor', () => {
    expectHttp(() => validateMediaFormFactor({}), 400, 'media_form_factor');
  });
});

describe('cleanFileName', () => {
  it('strips directory parts', () => {
    expect(cleanFileName({ file_name: 'C:\\videos\\wedding.mp4' })).toBe('wedding.mp4');
    expect(cleanFileName({ file_name: '/tmp/a/b/clip.mov' })).toBe('clip.mov');
  });
  it('rejects empty, dot and dotdot', () => {
    expectHttp(() => cleanFileName({ file_name: '   ' }), 400, 'file_name');
    expectHttp(() => cleanFileName({ file_name: '.' }), 400, 'file_name');
    expectHttp(() => cleanFileName({ file_name: '..' }), 400, 'file_name');
  });
  it('rejects an over-long name', () => {
    const e = expectHttp(() => cleanFileName({ file_name: 'a'.repeat(201) }), 400, 'file_name');
    expect(e.message).toBe('File name must be at most 200 characters');
  });
});

describe('requireUuid', () => {
  it('accepts a uuid', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(requireUuid(id, 'customerId')).toBe(id);
  });
  it('rejects a non-uuid with the param name', () => {
    expectHttp(() => requireUuid('abc', 'customerId'), 400, 'customerId');
    expectHttp(() => requireUuid(undefined, 'requestId'), 400, 'requestId');
  });
});
