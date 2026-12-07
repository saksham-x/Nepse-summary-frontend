const KATHMANDU_OFFSET_MS = (5 * 60 + 45) * 60_000;

export function kathmanduToday(now: Date = new Date()): string {
  return new Date(now.getTime() + KATHMANDU_OFFSET_MS).toISOString().slice(0, 10);
}

export function subtractMonths(date: string, months: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 - months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function subtractDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d - days)).toISOString().slice(0, 10);
}

export const RANGE_PRESETS = ['1W', '1M', '3M', '6M', 'YTD', '1Y', '3Y', 'ALL'] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
/** A preset, or 'CUSTOM' when the user picked their own From/To dates. */
export type RangeChoice = RangePreset | 'CUSTOM';

const PRESET_MONTHS: Partial<Record<RangePreset, number>> = { '1M': 1, '3M': 3, '6M': 6, '1Y': 12, '3Y': 36 };

export function presetFrom(preset: RangePreset, today: string = kathmanduToday()): string | undefined {
  if (preset === 'ALL') return undefined;
  if (preset === '1W') return subtractDays(today, 7);
  if (preset === 'YTD') return `${today.slice(0, 4)}-01-01`;
  return subtractMonths(today, PRESET_MONTHS[preset] as number);
}

export function isDateString(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}
