import { describe, expect, it } from 'vitest';
import { isDateString, presetFrom } from '../src/lib/dates';

describe('presetFrom', () => {
  const today = '2026-12-07';
  it('computes each zoom preset from today', () => {
    expect(presetFrom('1W', today)).toBe('2026-11-30');
    expect(presetFrom('1M', today)).toBe('2026-11-07');
    expect(presetFrom('6M', today)).toBe('2026-06-07');
    expect(presetFrom('YTD', today)).toBe('2026-01-01');
    expect(presetFrom('1Y', today)).toBe('2025-12-07');
    expect(presetFrom('ALL', today)).toBeUndefined();
  });
  it('crosses month and year boundaries', () => {
    expect(presetFrom('1W', '2026-01-03')).toBe('2025-12-27');
    expect(presetFrom('1M', '2026-03-31')).toBe('2026-02-28');
  });
});

describe('isDateString', () => {
  it('accepts only real YYYY-MM-DD dates', () => {
    expect(isDateString('2026-12-04')).toBe(true);
    expect(isDateString('2026-13-01')).toBe(false);
    expect(isDateString('04/12/2026')).toBe(false);
    expect(isDateString(null)).toBe(false);
  });
});
