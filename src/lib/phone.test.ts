import { describe, expect, it } from 'vitest';
import { normalizeContactMobile, parseExactTenDigitMobile } from './phone';

describe('phone helpers', () => {
  it('accepts only exact 10-digit mobile numbers for search/signup', () => {
    expect(parseExactTenDigitMobile('9876543210')).toBe('9876543210');
    expect(parseExactTenDigitMobile('98765-43210')).toBe('9876543210');
    expect(parseExactTenDigitMobile('98765')).toBeNull();
    expect(parseExactTenDigitMobile('919876543210')).toBeNull();
  });

  it('normalizes device contact numbers with country code or leading zero', () => {
    expect(normalizeContactMobile('+91 98765 43210')).toBe('9876543210');
    expect(normalizeContactMobile('09876543210')).toBe('9876543210');
    expect(normalizeContactMobile('9876543210')).toBe('9876543210');
    expect(normalizeContactMobile('12345')).toBeNull();
  });
});
