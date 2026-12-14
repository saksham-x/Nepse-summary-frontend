import { useEffect, useState, type ReactNode } from 'react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { isDateString, RANGE_PRESETS, type RangeChoice, type RangePreset } from '@/lib/dates';
import type { Interval } from '@/types/api';
import type { ChartRange } from '../hooks/use-chart-range';

const INTERVAL_OPTIONS = [
  { value: '1d', label: 'Daily', title: 'One candle per trading session' },
  { value: '1w', label: 'Weekly', title: 'Aggregated from daily candles (Sun–Sat)' },
  { value: '1mo', label: 'Monthly', title: 'Aggregated from daily candles' },
] as const;

const RANGE_TITLES: Record<RangePreset, string> = {
  '1W': 'Last week',
  '1M': 'Last month',
  '3M': 'Last 3 months',
  '6M': 'Last 6 months',
  YTD: 'Since 1 January',
  '1Y': 'Last year',
  '3Y': 'Last 3 years',
  ALL: 'All stored history',
};
const RANGE_OPTIONS = RANGE_PRESETS.map((r) => ({ value: r, label: r === 'ALL' ? 'All' : r, title: RANGE_TITLES[r] }));

const dateInput =
  'h-8 rounded-md border border-line bg-surface-1 px-2 text-xs text-ink-1 tabular focus:border-accent focus:outline-none aria-invalid:border-critical [color-scheme:light] dark:[color-scheme:dark]';

function DateRange({ from, to, today, onDates }: { from: string; to: string; today: string; onDates: (from: string, to: string) => void }) {
  const [draft, setDraft] = useState({ from, to });
  useEffect(() => setDraft({ from, to }), [from, to]);

  const apply = (next: { from: string; to: string }) => {
    setDraft(next);
    if (isDateString(next.from) && isDateString(next.to) && next.from <= next.to && (next.from !== from || next.to !== to)) onDates(next.from, next.to);
  };
  const invalid = isDateString(draft.from) && isDateString(draft.to) && draft.from > draft.to;

  return (
    <div className="flex items-center gap-1.5 text-xs text-ink-3">
      <input type="date" aria-label="From date" value={draft.from} max={draft.to || today} onChange={(e) => apply({ ...draft, from: e.target.value })} className={dateInput} aria-invalid={invalid} />
      <span aria-hidden>–</span>
      <input type="date" aria-label="To date" value={draft.to} min={draft.from || undefined} max={today} onChange={(e) => apply({ ...draft, to: e.target.value })} className={dateInput} aria-invalid={invalid} />
      {invalid && <span role="alert" className="text-critical">From must be on or before To</span>}
    </div>
  );
}

export function RangeControls({ r, shownFrom }: { r: ChartRange; shownFrom?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SegmentedControl<RangeChoice> label="Date range" options={RANGE_OPTIONS} value={r.range} onChange={(v) => r.choosePreset(v as RangePreset)} />
      <DateRange from={r.from ?? shownFrom ?? ''} to={r.to ?? r.today} today={r.today} onDates={r.chooseDates} />
    </div>
  );
}

export function IntervalControl({ value, onChange }: { value: Interval; onChange: (i: Interval) => void }) {
  return <SegmentedControl label="Interval" options={INTERVAL_OPTIONS} value={value} onChange={onChange} />;
}

export function ToolbarRow({ left, right }: { left: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      {left}
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
