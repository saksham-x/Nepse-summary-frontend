import type { ReactNode } from 'react';
import { Skeleton, Spinner } from '@/components/ui/Spinner';
import { Code, EmptyState, ErrorState } from '@/components/ui/States';
import { describeError } from '@/lib/error-messages';
import { formatInstantNpt, formatTradeDate } from '@/lib/format';
import type { HistoryStatus } from '@/types/api';
import type { ChartRange } from '../hooks/use-chart-range';
import type { SymbolCandles } from '../hooks/use-symbol-candles';

export function CandleStates({ symbol, data, r, height, label, children }: { symbol: string; data: SymbolCandles; r: ChartRange; height: string; label: string; children: ReactNode }) {
  const { history, meta } = data;
  if (history.isLoading) {
    return (
      <div className="relative">
        <Skeleton className={height} />
        <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-2"><Spinner /> {label}</span>
      </div>
    );
  }
  if (history.error && !history.data) return <ErrorState error={history.error} onRetry={() => void history.refetch()} />;
  if (meta?.dataStatus === 'NO_DATA') {
    return (
      <EmptyState title={`No candles stored for ${symbol} yet`}>
        The API imports the last year of daily candles from NEPSE when this page opens. If that failed, run{' '}
        <Code>npm run history -- --symbols {symbol}</Code> in mero-investment-api, or import older history from a CSV with <Code>npm run backfill</Code>.
      </EmptyState>
    );
  }
  if (meta?.dataStatus === 'NO_DATA_IN_RANGE') {
    return (
      <EmptyState title="No trading sessions in this range">
        <button type="button" className="text-accent underline" onClick={() => r.choosePreset('ALL')}>Show all history</button>
      </EmptyState>
    );
  }
  return <>{children}</>;
}

export function UpdatingPill({ data, className }: { data: SymbolCandles; className?: string }) {
  if (!data.history.isFetching || data.history.isLoading || data.isLoadingOlder) return null;
  return (
    <span className={`absolute z-10 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1/90 px-2 py-0.5 text-[11px] text-ink-2 shadow-sm ${className ?? ''}`}>
      <Spinner className="size-3" label="Updating" /> Updating…
    </span>
  );
}

export function HistoryNote({ status }: { status: HistoryStatus | undefined }) {
  if (!status || status.state === 'off') return null;
  if (status.state === 'pending') return <p className="inline-flex items-center gap-1.5 text-ink-2"><Spinner className="size-3" label="Importing history" /> Importing the last year of daily candles from NEPSE…</p>;
  if (status.state === 'failed') return <p className="text-ink-2"><span aria-hidden className="mr-1 font-bold text-warning">!</span>Couldn't import daily history from NEPSE just now ({status.errorCode}); showing stored candles.</p>;
  const changed = status.inserted + status.updated;
  return (
    <p>
      NEPSE daily history{status.oldest && status.newest ? ` ${formatTradeDate(status.oldest)} – ${formatTradeDate(status.newest)}` : ''}, checked {formatInstantNpt(status.importedAt)}
      {changed > 0 ? ` · ${changed} session${changed === 1 ? '' : 's'} filled in` : ''}
    </p>
  );
}

export function LoadOlderError({ data }: { data: SymbolCandles }) {
  if (!data.history.error || !data.history.data) return null;
  return <p className="text-ink-2">Loading more candles failed: {describeError(data.history.error).description}</p>;
}
