import { useMemo } from 'react';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { usePreferences } from '@/features/preferences/preferences-context';
import { describeError } from '@/lib/error-messages';
import type { IndicatorType } from '@/types/api';
import { pick, type ChartRange } from '../hooks/use-chart-range';
import { useIndicatorSeries } from '../hooks/use-indicator-series';
import type { SymbolCandles } from '../hooks/use-symbol-candles';
import { enabledIndicators, indicatorTitle } from '../lib/indicators';
import { CandleStates, HistoryNote, LoadOlderError, UpdatingPill } from './CandleStates';
import { IntervalControl, RangeControls, ToolbarRow } from './ChartToolbar';
import { IndicatorSettingsPanel } from './IndicatorSettingsPanel';
import { PriceChart, type ChartType } from './PriceChart';

const CHART_TYPES = ['candles', 'line'] as const;

export function ChartPanel({ symbol, r, data }: { symbol: string; r: ChartRange; data: SymbolCandles }) {
  const chartType = pick<ChartType>(r.params.get('type'), CHART_TYPES, 'candles');
  const { candles, meta } = data;

  const { indicators: settings, setIndicators } = usePreferences();
  const types = enabledIndicators(settings);
  const series = useIndicatorSeries({
    symbol,
    interval: r.interval,
    from: r.from,
    to: r.to,
    pageParams: (data.history.data?.pageParams ?? []) as (string | undefined)[],
    types,
    settings,
  });
  const titles = useMemo(
    () => Object.fromEntries((['sma', 'ema', 'rsi', 'macd'] as IndicatorType[]).map((t) => [t, indicatorTitle(t, settings)])) as Record<IndicatorType, string>,
    [settings],
  );

  const notices = series.flatMap((s) => {
    if (s.error) return [`${titles[s.type]}: ${describeError(s.error).description}`];
    if (s.insufficientHistory) return [`${titles[s.type]}: not enough history yet (needs more than ${s.warmupBars} ${r.interval} candles).`];
    return [];
  });

  return (
    <Card className="overflow-hidden">
      <div className="space-y-3 border-b border-line px-4 py-3">
        <ToolbarRow
          left={<RangeControls r={r} shownFrom={candles[0]?.time} />}
          right={
            <>
              <IntervalControl value={r.interval} onChange={r.setInterval} />
              <SegmentedControl
                label="Chart type"
                options={[
                  { value: 'candles', label: 'Candles' },
                  { value: 'line', label: 'Line' },
                ]}
                value={chartType}
                onChange={(v) => r.setUrl({ type: [v, 'candles'] })}
              />
            </>
          }
        />
        <div className="border-t border-dashed border-line pt-3">
          <IndicatorSettingsPanel value={settings} onChange={setIndicators} />
        </div>
      </div>

      <div className="relative">
        <UpdatingPill data={data} className="top-2 right-24" />
        <CandleStates symbol={symbol} data={data} r={r} height="h-[520px] m-4" label="Loading chart…">
          <PriceChart
            candles={candles}
            indicators={series}
            titles={titles}
            chartType={chartType}
            viewKey={`${symbol}|${r.interval}|${r.range}|${r.from ?? ''}|${r.to ?? ''}`}
            initialBars={r.range === 'ALL' ? 150 : Number.MAX_SAFE_INTEGER}
            hasMore={data.hasMore}
            isLoadingOlder={data.isLoadingOlder}
            onLoadOlder={data.loadOlder}
          />
        </CandleStates>
      </div>

      <div className="space-y-1 border-t border-line bg-surface-2/40 px-4 py-2 text-[11px] text-ink-3">
        {notices.map((n) => (
          <p key={n} className="text-ink-2"><span aria-hidden className="mr-1 font-bold text-warning">!</span>{n}</p>
        ))}
        {r.to && <p>Showing up to {r.to}; live prices appear when the range reaches today.</p>}
        <LoadOlderError data={data} />
        <HistoryNote status={meta?.history} />
        <p>
          {candles.length} candles{data.hasMore ? ' · drag left for older history' : ''} · Unadjusted for corporate actions · Indicators are descriptive, not buy or sell advice
        </p>
      </div>
    </Card>
  );
}
