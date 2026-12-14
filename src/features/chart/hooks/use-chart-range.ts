import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { isDateString, kathmanduToday, presetFrom, RANGE_PRESETS, type RangeChoice, type RangePreset } from '@/lib/dates';
import { INTERVALS, type Interval } from '@/types/api';

export function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function useChartRange() {
  const [params, setParams] = useSearchParams();
  const today = kathmanduToday();
  const customFrom = params.get('from');
  const customTo = params.get('to');
  const isCustom = isDateString(customFrom) && isDateString(customTo) && customFrom <= customTo;
  const preset = pick<RangePreset>(params.get('range'), RANGE_PRESETS, 'ALL');
  const range: RangeChoice = isCustom ? 'CUSTOM' : preset;
  const interval = pick<Interval>(params.get('interval'), INTERVALS, '1d');

  const setUrl = (changes: Record<string, [string | null, string?]>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, [value, fallback]] of Object.entries(changes)) {
          if (value === null || value === fallback) next.delete(key);
          else next.set(key, value);
        }
        return next;
      },
      { replace: true },
    );

  const from = useMemo(() => (isCustom ? customFrom : presetFrom(preset, today)), [isCustom, customFrom, preset, today]);
  // An open-ended range keeps today's live candle in view; so does a custom range that ends today.
  const to = isCustom && customTo < today ? customTo : undefined;

  return {
    params,
    setUrl,
    today,
    range,
    from,
    to,
    interval,
    setInterval: (v: Interval) => setUrl({ interval: [v, '1d'] }),
    choosePreset: (r: RangePreset) => setUrl({ range: [r, 'ALL'], from: [null], to: [null] }),
    chooseDates: (f: string, t: string) => setUrl({ range: [null], from: [f], to: [t] }),
  };
}

export type ChartRange = ReturnType<typeof useChartRange>;
