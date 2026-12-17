import { describe, expect, it } from 'vitest';
import {
  formatLocalDateTime,
  localDateTimeToUtcIso,
  toLocalDateTimeInputValue,
} from './date';

describe('date helpers', () => {
  it('converts local datetime input to standard UTC ISO-8601 format', () => {
    const localInput = toLocalDateTimeInputValue(new Date('2026-05-26T10:15:00Z'));
    const utcIso = localDateTimeToUtcIso(localInput);
    expect(utcIso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(new Date(utcIso).getTime()).toBe(
      new Date('2026-05-26T10:15:00Z').getTime(),
    );
  });

  it('formats a UTC timestamp into "DD Mon YYYY, h:mm AM/PM" in local timezone', () => {
    const sample = '2026-05-26T12:00:00.000Z';
    const formatted = formatLocalDateTime(sample);
    expect(formatted).toMatch(/^\d{2} [A-Za-z]{3} \d{4}, \d{1,2}:\d{2} (AM|PM)$/);
  });
});
