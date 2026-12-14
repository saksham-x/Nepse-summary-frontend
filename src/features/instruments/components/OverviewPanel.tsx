import type { ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { ChangeIndicator } from '@/components/ui/ChangeIndicator';
import { Skeleton } from '@/components/ui/Spinner';
import { useQuote } from '@/features/market-data/api';
import { RangeBar } from '@/features/market-data/components/QuoteCard';
import type { MarketStatus } from '@/features/market-data/use-live-symbol';
import { formatAge, formatInstantNpt, formatInteger, formatPrice, formatTradeDate } from '@/lib/format';
import type { InstrumentDetails } from '@/types/api';

function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-line">{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm">
      <dt className="text-ink-3">{label}</dt>
      <dd className="tabular min-w-0 truncate text-right text-ink-1">{children}</dd>
    </div>
  );
}

export function OverviewPanel({ symbol, instrument, market }: { symbol: string; instrument: InstrumentDetails | undefined; market: MarketStatus | null }) {
  const quote = useQuote(symbol);
  const q = quote.data?.data;
  const f = quote.data?.meta.freshness;
  const c = instrument?.dailyCandles;

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card>
        <CardHeader title="Latest session" subtitle={q ? formatTradeDate(q.businessDate) : undefined} />
        {q ? (
          <Rows>
            <Row label="Last traded price">{formatPrice(q.lastTradedPrice)}</Row>
            <Row label="Change"><ChangeIndicator change={q.change} percent={q.changePercent} /></Row>
            <Row label="Previous close">{formatPrice(q.previousClose)}</Row>
            <Row label="Volume">{formatInteger(q.totalTradedQuantity)}</Row>
            <Row label="Trades">{formatInteger(q.totalTrades)}</Row>
            <Row label="52-week high">{formatPrice(q.fiftyTwoWeekHigh)}</Row>
            <Row label="52-week low">{formatPrice(q.fiftyTwoWeekLow)}</Row>
            <div className="px-4 py-3"><RangeBar low={q.fiftyTwoWeekLow} high={q.fiftyTwoWeekHigh} value={q.lastTradedPrice} /></div>
          </Rows>
        ) : (
          <div className="space-y-2 p-4">{quote.isLoading ? [1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-5" />) : <p className="text-sm text-ink-3">No price stored yet.</p>}</div>
        )}
      </Card>

      <Card>
        <CardHeader title="Company" />
        {instrument ? (
          <Rows>
            <Row label="Symbol"><span className="font-mono">{instrument.symbol}</span></Row>
            <Row label="Name"><span title={instrument.name ?? undefined}>{instrument.name ?? '—'}</span></Row>
            <Row label="Sector">{instrument.sector ?? '—'}</Row>
            <Row label="Type">{instrument.instrumentType ?? '—'}</Row>
            <Row label="Trading">{instrument.isActive ? 'Active' : 'Inactive'}</Row>
          </Rows>
        ) : (
          <div className="space-y-2 p-4">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-5" />)}</div>
        )}
      </Card>

      <Card>
        <CardHeader title="Data" subtitle="Where these numbers come from and how fresh they are." />
        <Rows>
          <Row label="Market">{market ? (market.isOpen ? 'Open' : 'Closed') : f ? (f.marketOpenAtFetch ? 'Open' : 'Closed') : '—'}</Row>
          <Row label="Price fetched">{f ? formatAge(f.ageSeconds) : '—'}</Row>
          <Row label="NEPSE time">{formatInstantNpt(q?.sourceUpdatedAt)}</Row>
          <Row label="Daily candles stored">{c ? formatInteger(c.count) : '—'}</Row>
          <Row label="Stored history">{c?.count ? `${formatTradeDate(c.firstDate)} – ${formatTradeDate(c.lastDate)}` : '—'}</Row>
          <Row label="Last synced">{formatInstantNpt(instrument?.lastSyncedAt)}</Row>
          <Row label="Source">nepalstock.com.np</Row>
        </Rows>
        <p className="border-t border-line px-4 py-2.5 text-[11px] text-ink-3">
          Prices are not adjusted for bonus or right shares. Nothing here is investment advice.
        </p>
      </Card>
    </div>
  );
}
