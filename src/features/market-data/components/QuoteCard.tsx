import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';
import { ChangeIndicator } from '@/components/ui/ChangeIndicator';
import { Skeleton, Spinner } from '@/components/ui/Spinner';
import { Code, ErrorState } from '@/components/ui/States';
import { StatusBadge, type Status } from '@/components/ui/StatusBadge';
import { ApiError } from '@/lib/api-client';
import { formatAge, formatCompact, formatInstantNpt, formatInteger, formatPrice, formatTradeDate } from '@/lib/format';
import type { InstrumentDetails, Quote, QuoteMeta } from '@/types/api';
import { useQuote } from '../api';
import { useRefreshSymbol, type LiveStatus, type MarketStatus } from '../use-live-symbol';

export function RefreshButton({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      title="Fetch the latest price and daily history from NEPSE now"
      className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface-1 px-2.5 text-xs font-medium text-ink-1 hover:bg-surface-2 disabled:cursor-wait disabled:opacity-70"
    >
      {busy ? <Spinner className="size-3" label="Refreshing" /> : <span aria-hidden>↻</span>}
      {busy ? 'Refreshing…' : 'Refresh'}
    </button>
  );
}

function statusOf(meta: QuoteMeta, live: LiveStatus | undefined, marketOpen: boolean): { status: Status; label: string; title: string } {
  const f = meta.freshness;
  if (meta.refresh.attempted && meta.refresh.succeeded === false) {
    return { status: 'serious', label: 'Refresh failed', title: `NEPSE didn't answer (${meta.refresh.errorCode}); showing stored data` };
  }
  if (!marketOpen) return { status: 'neutral', label: 'Market closed', title: 'Showing the latest session; prices update again when the market opens (Sun–Thu, 11:00–15:00 NPT)' };
  if (live === 'live' && !f.isStale) return { status: 'good', label: 'Live', title: 'Prices are pushed as they change (about every 10 s)' };
  if (live === 'connecting') return { status: 'neutral', label: 'Connecting…', title: 'Opening the live connection' };
  if (live === 'reconnecting' || live === 'error') return { status: 'warning', label: 'Live paused', title: 'Live connection lost; checking every minute meanwhile' };
  return { status: 'warning', label: `Delayed · ${formatAge(f.ageSeconds)}`, title: `Older than ${f.maxAgeSeconds}s` };
}

export function RangeBar({ low, high, value }: { low: number | null; high: number | null; value: number }) {
  if (low === null || high === null || high <= low) return <span className="text-ink-3">—</span>;
  const pct = Math.min(100, Math.max(0, ((value - low) / (high - low)) * 100));
  return (
    <div className="min-w-32">
      <div className="tabular flex justify-between text-[11px] text-ink-3">
        <span>{formatPrice(low)}</span>
        <span>{formatPrice(high)}</span>
      </div>
      <div className="relative mt-1 h-1.5 rounded-full bg-surface-2" role="img" aria-label={`Last price is ${Math.round(pct)}% of the way from the 52-week low to the high`}>
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent/40" style={{ width: `${pct}%` }} />
        <div className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-1 bg-accent" style={{ left: `${pct}%` }} />
      </div>
    </div>
  );
}

function Title({ symbol, instrument }: { symbol: string; instrument: InstrumentDetails | undefined }) {
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="font-mono text-2xl font-bold tracking-tight text-ink-1">{symbol}</h1>
        {instrument ? <p className="truncate text-base text-ink-2">{instrument.name ?? 'Name not synced yet'}</p> : <Skeleton className="h-5 w-56" />}
      </div>
      {instrument && (
        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]">
          {[instrument.sector, instrument.instrumentType, !instrument.isActive && 'Inactive'].filter(Boolean).map((t) => (
            <span key={String(t)} className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-ink-2">{t}</span>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, children, title }: { label: string; children: ReactNode; title?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-ink-3">{label}</dt>
      <dd className="tabular mt-0.5 text-sm text-ink-1" title={title}>{children}</dd>
    </div>
  );
}

function QuoteStats({ q }: { q: Quote }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line px-5 py-3 sm:grid-cols-4 lg:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.6fr)]">
      <Stat label="Previous close">{formatPrice(q.previousClose)}</Stat>
      <Stat label="Volume" title={formatInteger(q.totalTradedQuantity)}>{formatCompact(q.totalTradedQuantity)}</Stat>
      <Stat label="Trades">{formatInteger(q.totalTrades)}</Stat>
      <Stat label="Session">{formatTradeDate(q.businessDate)}</Stat>
      <div className="col-span-2 sm:col-span-4 lg:col-span-1">
        <dt className="text-[11px] text-ink-3">52-week range</dt>
        <dd className="mt-1"><RangeBar low={q.fiftyTwoWeekLow} high={q.fiftyTwoWeekHigh} value={q.lastTradedPrice} /></dd>
      </div>
    </dl>
  );
}

export function QuoteCard({ symbol, instrument, live, market }: { symbol: string; instrument?: InstrumentDetails; live?: LiveStatus; market?: MarketStatus | null }) {
  const { data, isLoading, error, isFetching, refetch } = useQuote(symbol);
  const { refresh, isRefreshing, error: refreshError } = useRefreshSymbol(symbol);

  const body = (() => {
    if (isLoading) {
      return (
        <div className="mt-4 space-y-2">
          <div className="flex items-center gap-2 text-xs text-ink-3"><Spinner className="size-3" /> Loading latest price…</div>
          <Skeleton className="h-9 w-40" />
        </div>
      );
    }
    if (error && !data) {
      const noQuote = error instanceof ApiError && error.code === 'QUOTE_NOT_AVAILABLE';
      if (!noQuote) return <ErrorState error={error} onRetry={() => void refetch()} compact />;
      return (
        <div className="mt-4 text-sm text-ink-2">
          <p className="font-semibold text-ink-1">No price stored yet</p>
          <p className="mt-1">Press Refresh to fetch it, or run <Code>npm run sync -- --symbols {symbol}</Code> in mero-investment-api.</p>
          {refreshError && <p className="mt-2 text-xs text-critical">Couldn't reach NEPSE. Try again in a moment.</p>}
        </div>
      );
    }
    return null;
  })();

  const q = data?.data;
  const chip = data ? statusOf(data.meta, live, market?.isOpen ?? data.meta.freshness.marketOpenAtFetch) : null;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 px-5 pt-4 pb-4">
        <div className="min-w-0 space-y-3">
          <Title symbol={symbol} instrument={instrument} />
          {q && (
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="tabular text-4xl font-semibold tracking-tight text-ink-1">
                {formatPrice(q.lastTradedPrice)} <span className="text-sm font-normal text-ink-3">NPR</span>
              </p>
              <ChangeIndicator change={q.change} percent={q.changePercent} className="text-base" />
            </div>
          )}
          {body}
        </div>
        <div className="flex flex-col items-start gap-1.5 sm:items-end">
          <div className="flex items-center gap-2">
            {chip && <StatusBadge status={chip.status} title={chip.title}>{chip.label}</StatusBadge>}
            <RefreshButton onClick={refresh} busy={isRefreshing} />
          </div>
          {data && (
            <p className="flex items-center gap-1.5 text-[11px] text-ink-3">
              {isFetching && !isRefreshing && <Spinner className="size-3" label="Updating price" />}
              Updated {formatAge(data.meta.freshness.ageSeconds)} · NEPSE time {formatInstantNpt(data.data.sourceUpdatedAt)}
            </p>
          )}
          {data && (error || refreshError) && <p className="text-[11px] text-ink-3">Latest refresh failed; showing the last good price.</p>}
        </div>
      </div>
      {q && <QuoteStats q={q} />}
    </Card>
  );
}
