import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/Form';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { isDateString, RANGE_PRESETS, type RangeChoice, type RangePreset } from '@/lib/dates';
import type { Interval } from '@/types/api';
import type { ChartType } from './PriceChart';

interface Props {
  interval: Interval;
  onInterval: (i: Interval) => void;
  range: RangeChoice;
  onRange: (r: RangePreset) => void;
  /** The dates the chart is showing: from the preset, the custom pick, or the loaded data for "All". */
  from: string;
  to: string;
  today: string;
  onDates: (from: string, to: string) => void;
  chartType: ChartType;
  onChartType: (t: ChartType) => void;
  view: 'chart' | 'table';
  onView: (v: 'chart' | 'table') => void;
}

const INTERVAL_OPTIONS = [
  { value: '1d', label: '1D', title: 'Daily' },
  { value: '1w', label: '1W', title: 'Weekly (aggregated from daily candles)' },
  { value: '1mo', label: '1M', title: 'Monthly (aggregated from daily candles)' },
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

/** From/To pickers. Applies when a full valid date is entered, so typing doesn't reload the chart per keystroke. */
function DateRange({ from, to, today, onDates }: Pick<Props, 'from' | 'to' | 'today' | 'onDates'>) {
  const [draft, setDraft] = useState({ from, to });
  useEffect(() => setDraft({ from, to }), [from, to]);

  const apply = (next: { from: string; to: string }) => {
    setDraft(next);
    if (!isDateString(next.from) || !isDateString(next.to)) return;
    if (next.from > next.to) return;
    if (next.from !== from || next.to !== to) onDates(next.from, next.to);
  };
  const invalid = isDateString(draft.from) && isDateString(draft.to) && draft.from > draft.to;

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
      <label className="flex items-center gap-1.5">
        From
        <Input type="date" value={draft.from} max={draft.to || today} onChange={(e) => apply({ ...draft, from: e.target.value })} className="h-8 w-[9.5rem] py-0 text-xs" aria-invalid={invalid} />
      </label>
      <label className="flex items-center gap-1.5">
        To
        <Input type="date" value={draft.to} min={draft.from || undefined} max={today} onChange={(e) => apply({ ...draft, to: e.target.value })} className="h-8 w-[9.5rem] py-0 text-xs" aria-invalid={invalid} />
      </label>
      {invalid && <span className="text-critical">From must be on or before To.</span>}
    </div>
  );
}

export function ChartToolbar({ interval, onInterval, range, onRange, from, to, today, onDates, chartType, onChartType, view, onView }: Props) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-ink-3">Zoom</span>
        <SegmentedControl<RangeChoice> label="Date range" options={RANGE_OPTIONS} value={range} onChange={(v) => onRange(v as RangePreset)} />
        <DateRange from={from} to={to} today={today} onDates={onDates} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl label="Interval" options={INTERVAL_OPTIONS} value={interval} onChange={onInterval} />
        <SegmentedControl
          label="Chart type"
          options={[
            { value: 'candles', label: 'Candles' },
            { value: 'line', label: 'Line' },
          ]}
          value={chartType}
          onChange={onChartType}
        />
        <SegmentedControl
          label="View"
          options={[
            { value: 'chart', label: 'Chart' },
            { value: 'table', label: 'Table' },
          ]}
          value={view}
          onChange={onView}
        />
      </div>
    </div>
  );
}
