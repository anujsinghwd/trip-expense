/**
 * Validates that a typed input contains an exact 10-digit mobile number.
 * Returns the 10-digit string or null if invalid.
 */
export function parseExactTenDigitMobile(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  return /^[0-9]{10}$/.test(digits) ? digits : null;
}

/**
 * Normalizes a phone number returned by the device Contact Picker API
 * (which may include spaces, dashes, leading 0, or a country code like +91)
 * into a 10-digit local mobile number when possible.
 */
export function normalizeContactMobile(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return digits;
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return null;
}
