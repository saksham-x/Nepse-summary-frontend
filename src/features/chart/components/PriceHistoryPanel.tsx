import { useMemo, type ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import { ChangeIndicator } from '@/components/ui/ChangeIndicator';
import { formatCompact, formatInteger, formatPrice, formatTradeDate } from '@/lib/format';
import type { ChartRange } from '../hooks/use-chart-range';
import type { SymbolCandles } from '../hooks/use-symbol-candles';
import { candlesToCsv, summarize } from '../lib/range-summary';
import { CandleStates, HistoryNote, LoadOlderError, UpdatingPill } from './CandleStates';
import { CandleTable } from './CandleTable';
import { IntervalControl, RangeControls, ToolbarRow } from './ChartToolbar';

function Stat({ label, children, sub }: { label: string; children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-2/40 px-3 py-2">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="tabular mt-0.5 truncate text-sm font-semibold text-ink-1">{children}</dd>
      {sub && <dd className="truncate text-[11px] text-ink-3">{sub}</dd>}
    </div>
  );
}

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

export function PriceHistoryPanel({ symbol, r, data }: { symbol: string; r: ChartRange; data: SymbolCandles }) {
  const { candles, meta } = data;
  const s = useMemo(() => summarize(candles), [candles]);
  const unit = r.interval === '1d' ? 'session' : r.interval === '1w' ? 'week' : 'month';

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <ToolbarRow
          left={<RangeControls r={r} shownFrom={candles[0]?.time} />}
          right={
            <>
              <IntervalControl value={r.interval} onChange={r.setInterval} />
              <button
                type="button"
                disabled={candles.length === 0}
                onClick={() => download(`${symbol}-${candles[0]?.time}-${candles[candles.length - 1]?.time}-${r.interval}.csv`, candlesToCsv(symbol, candles))}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs font-medium text-ink-1 hover:bg-surface-2 disabled:opacity-50"
              >
                <span aria-hidden>⤓</span> CSV
              </button>
            </>
          }
        />
      </div>

      <div className="relative">
        <UpdatingPill data={data} className="top-2 right-4" />
        <CandleStates symbol={symbol} data={data} r={r} height="h-72 m-4" label="Loading price history…">
          {s && (
            <dl className="grid grid-cols-2 gap-2 border-b border-line p-4 sm:grid-cols-3 lg:grid-cols-6">
              <Stat label="Change in range" sub={`${formatPrice(s.first.open)} → ${formatPrice(s.last.close)}`}>
                <ChangeIndicator change={s.change} percent={s.changePercent} />
              </Stat>
              <Stat label="Highest" sub={formatTradeDate(s.high.time)}>{formatPrice(s.high.value)}</Stat>
              <Stat label="Lowest" sub={formatTradeDate(s.low.time)}>{formatPrice(s.low.value)}</Stat>
              <Stat label={`Average volume / ${unit}`}>{formatCompact(s.averageVolume)}</Stat>
              <Stat label="Total volume" sub={formatInteger(s.totalVolume)}>{formatCompact(s.totalVolume)}</Stat>
              <Stat label={`${unit[0]!.toUpperCase()}${unit.slice(1)}s`} sub={`${formatTradeDate(s.first.time)} – ${formatTradeDate(s.last.time)}`}>{formatInteger(s.sessions)}</Stat>
            </dl>
          )}
          <CandleTable candles={candles} hasMore={data.hasMore} isLoadingOlder={data.isLoadingOlder} onLoadOlder={data.loadOlder} />
        </CandleStates>
      </div>

      <div className="space-y-1 border-t border-line bg-surface-2/40 px-4 py-2 text-[11px] text-ink-3">
        {data.hasMore && <p className="text-ink-2">The summary covers the {candles.length} newest {unit}s loaded; load older candles to include the rest.</p>}
        <LoadOlderError data={data} />
        <HistoryNote status={meta?.history} />
        <p>Newest first · Change compares each close with the previous one · Unadjusted for corporate actions</p>
      </div>
    </Card>
  );
}
