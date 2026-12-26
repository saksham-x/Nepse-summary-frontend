import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { instrumentPath } from '@/app/routes';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Form';
import { Skeleton, Spinner } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/States';
import { useSignalScan } from '@/features/signals/api';
import { SIGNAL_LABEL, signalTone, useSignalColors } from '@/features/signals/components/SignalCard';
import { cn } from '@/lib/cn';
import { formatPercent, formatPrice, formatTradeDate } from '@/lib/format';
import type { ScanList, ScanMeta, ScanRow, ScanSkipReason } from '@/types/api';

const LISTS: { id: ScanList; title: string; hint: string }[] = [
  { id: 'buy', title: 'Top buy signals', hint: 'Score +40 or more, strongest first' },
  { id: 'sell', title: 'Top sell signals', hint: 'Score −40 or less, weakest first' },
  { id: 'holdNearBuy', title: 'Hold, nearing buy', hint: 'Score +20 to +39, closest to turning buy first' },
  { id: 'hold', title: 'Hold', hint: 'Score −19 to +19, no clear direction. Most traded first' },
  { id: 'holdNearSell', title: 'Hold, nearing sell', hint: 'Score −20 to −39, closest to turning sell first' },
];

const SKIP_LABEL: Record<ScanSkipReason, string> = {
  LOW_LIQUIDITY: 'Low turnover',
  NOT_TRADED_RECENTLY: 'Not traded enough recently',
  INSUFFICIENT_DATA: 'Not enough history',
  LIMITED_HISTORY: 'Too few rules have history',
  PRICE_ADJUSTMENT: 'Unexplained price drop (often promoter shares)',
};

const crore = (npr: number) => `Rs ${(npr / 1e7).toFixed(npr >= 1e9 ? 0 : 1)} cr`;

/** Rs 50 lakh, Rs 1 crore… the way NEPSE turnover is usually quoted. */
const lakhs = (npr: number) => (npr <= 0 ? 'No minimum' : npr >= 1e7 ? `Rs ${npr / 1e7} crore` : `Rs ${npr / 1e5} lakh`);

const TURNOVER_OPTIONS = [0, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000];
const DEFAULT_TURNOVER = 5_000_000;

function ScoreChip({ row }: { row: ScanRow }) {
  const colors = useSignalColors();
  const color = signalTone(row.signal, colors);
  return (
    <span
      className="tabular inline-flex min-w-12 justify-center rounded-md px-1.5 py-0.5 text-xs font-semibold"
      style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)` }}
      title={`${SIGNAL_LABEL[row.signal]} · score ${row.score}`}
    >
      {row.score > 0 ? `+${row.score}` : row.score}
    </span>
  );
}

function Row({ row, rank }: { row: ScanRow; rank: number }) {
  const colors = useSignalColors();
  const strong = row.signal === 'STRONG_BUY' || row.signal === 'STRONG_SELL';
  const dir = row.changePercent === null ? 0 : Math.sign(row.changePercent);
  return (
    <li>
      <Link to={instrumentPath(row.symbol)} className="flex gap-3 px-4 py-2.5 hover:bg-surface-2">
        <span className="tabular w-4 shrink-0 pt-0.5 text-right text-xs text-ink-3">{rank}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p className="flex min-w-0 items-baseline gap-2">
              <span className="font-mono text-sm font-semibold text-ink-1">{row.symbol}</span>
              <span className="truncate text-xs text-ink-3">{row.name ?? row.sector ?? ''}</span>
            </p>
            <ScoreChip row={row} />
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-3">
            <span className="tabular text-ink-2">{formatPrice(row.close)}</span>
            <span className="tabular" style={{ color: dir > 0 ? colors.up : dir < 0 ? colors.down : undefined }}>{formatPercent(row.changePercent)}</span>
            <span title="Average daily turnover, last 20 sessions">· {crore(row.avgTurnover)}/day</span>
            {strong && <span className="rounded border border-line px-1 font-semibold text-ink-2">{SIGNAL_LABEL[row.signal]}</span>}
            {row.adjustments.length > 0 && (
              <span
                className="rounded border border-line px-1 text-ink-2"
                title={`Prices adjusted for ${row.adjustments.map((a) => `${a.label} (${formatTradeDate(a.exDate)})`).join(', ')}`}
              >
                Adjusted
              </span>
            )}
            {row.truncated && (
              <span className="rounded border border-line px-1 text-ink-2" title="An unexplained price drop: only the sessions since it were scored">Partial history</span>
            )}
            {row.changed && row.previousSignal && (
              <span className="rounded bg-accent/15 px-1 font-semibold text-accent" title={`Previous session: ${SIGNAL_LABEL[row.previousSignal]} (${row.previousScore})`}>
                New · was {SIGNAL_LABEL[row.previousSignal]}
              </span>
            )}
          </div>
          {(row.reasons.length > 0 || row.against.length > 0) && (
            <p className="mt-0.5 truncate text-[11px] text-ink-3" title={[...row.reasons.map((r) => `✓ ${r}`), ...row.against.map((r) => `✕ ${r}`)].join('\n')}>
              {row.reasons.length > 0 ? (
                <>
                  <span aria-hidden style={{ color: row.score > 0 ? colors.up : colors.down }}>{row.score > 0 ? '▲' : '▼'}</span>{' '}
                  <span className="sr-only">{row.score > 0 ? 'Bullish:' : 'Bearish:'}</span>
                  {row.reasons.slice(0, 3).join(' · ')}
                </>
              ) : (
                `Mixed: ${row.against.slice(0, 3).join(' · ')}`
              )}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}

function ListCard({ title, hint, list, loading }: { title: string; hint: string; list?: { total: number; items: ScanRow[] }; loading: boolean }) {
  return (
    <Card className="flex flex-col overflow-hidden">
      <div className="border-b border-line px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink-1">{title}</h2>
          {list && <span className="text-[11px] text-ink-3">{list.items.length < list.total ? `top ${list.items.length} of ${list.total}` : `${list.total} stocks`}</span>}
        </div>
        <p className="mt-0.5 text-[11px] text-ink-3">{hint}</p>
      </div>
      {loading && !list ? (
        <div className="space-y-2 p-4">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-10" />)}
        </div>
      ) : list && list.items.length > 0 ? (
        <ol className="divide-y divide-line">
          {list.items.map((r, i) => <Row key={r.symbol} row={r} rank={i + 1} />)}
        </ol>
      ) : (
        <p className="px-4 py-8 text-center text-xs text-ink-3">No stocks in this group today.</p>
      )}
    </Card>
  );
}

function Skipped({ meta }: { meta: ScanMeta }) {
  const reasons = (Object.keys(meta.skipped.byReason) as ScanSkipReason[]).filter((r) => meta.skipped.byReason[r] > 0);
  if (meta.skipped.total === 0) return null;
  return (
    <details className="group text-xs">
      <summary className="cursor-pointer text-accent hover:underline">Why were {meta.skipped.total} stocks skipped?</summary>
      <div className="mt-2 space-y-3 rounded-lg border border-line bg-surface-2/50 p-3">
        <p className="text-ink-3">
          Only stocks with an average turnover of at least {lakhs(meta.thresholds.minTurnover)} a day that traded on {meta.thresholds.minActiveSessions} or more of the last {meta.thresholds.window} sessions are ranked.
        </p>
        {reasons.map((r) => {
          const items = meta.skipped.items.filter((s) => s.reason === r);
          return (
            <div key={r}>
              <p className="font-semibold text-ink-2">{SKIP_LABEL[r]} · {items.length}</p>
              <p className="mt-1 flex flex-wrap gap-1">
                {items.map((s) => (
                  <Link key={s.symbol} to={instrumentPath(s.symbol)} title={s.detail} className="rounded border border-line px-1.5 py-0.5 font-mono text-[11px] text-ink-2 hover:bg-surface-2">
                    {s.symbol}
                  </Link>
                ))}
              </p>
            </div>
          );
        })}
      </div>
    </details>
  );
}

export function SignalsPage() {
  const [params, setParams] = useSearchParams();
  const sector = params.get('sector') || undefined;
  const turnoverParam = Number(params.get('minTurnover'));
  const minTurnover = params.has('minTurnover') && Number.isFinite(turnoverParam) && turnoverParam >= 0 ? turnoverParam : undefined;
  const scan = useSignalScan({ sector, minTurnover });
  const meta = scan.data?.meta;
  const defaultTurnover = meta?.thresholds.defaultMinTurnover ?? DEFAULT_TURNOVER;
  const turnover = minTurnover ?? defaultTurnover;
  const turnoverOptions = [...new Set([...TURNOVER_OPTIONS, defaultTurnover, turnover])].sort((a, b) => a - b);
  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const [sectors, setSectors] = useState<string[]>([]);

  useEffect(() => {
    document.title = 'Signals · Mero Investment';
    return () => {
      document.title = 'Mero Investment';
    };
  }, []);
  useEffect(() => {
    if (meta?.sectors.length) setSectors(meta.sectors);
  }, [meta?.sectors]);

  return (
    <div className="space-y-5">
      <Card className="px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-ink-1">Technical signals</h1>
            <p className="mt-1 text-sm text-ink-2">
              {meta ? (
                <>
                  As of the {formatTradeDate(meta.asOf)} close · {meta.scanned} stocks scanned · {meta.ranked} ranked
                  {meta.changedToday > 0 && <> · <span className="text-accent">{meta.changedToday} changed signal today</span></>}
                  {meta.adjustedStocks > 0 && <> · {meta.adjustedStocks} adjusted for bonus/right shares</>}
                </>
              ) : (
                'Every listed equity is scored with the same rules as the stock pages.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {scan.isFetching && <Spinner className="size-4" label="Analysing stocks" />}
            <label className="flex items-center gap-1.5 text-xs text-ink-3" htmlFor="turnover-filter" title="Skip stocks whose average daily turnover over the last 20 sessions is below this">
              Min. turnover
              <Select
                id="turnover-filter"
                value={String(turnover)}
                onChange={(e) => setParam('minTurnover', Number(e.target.value) === defaultTurnover ? null : e.target.value)}
                className="h-8 w-40 text-xs"
              >
                {turnoverOptions.map((t) => (
                  <option key={t} value={t}>
                    {lakhs(t)}{t > 0 ? '/day' : ''}{t === defaultTurnover ? ' (default)' : ''}
                  </option>
                ))}
              </Select>
            </label>
            <label className="sr-only" htmlFor="sector-filter">Sector</label>
            <Select
              id="sector-filter"
              value={sector ?? ''}
              onChange={(e) => setParam('sector', e.target.value || null)}
              className="h-8 w-56 text-xs"
            >
              <option value="">All sectors</option>
              {sectors.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <button
              type="button"
              onClick={() => void scan.refetch()}
              disabled={scan.isFetching}
              className="inline-flex h-8 items-center rounded-md border border-line bg-surface-1 px-2.5 text-xs font-medium text-ink-1 hover:bg-surface-2 disabled:opacity-60"
            >
              ↻ Re-scan
            </button>
          </div>
        </div>
        {meta && (
          <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-t border-line pt-3">
            <Skipped meta={meta} />
            <p className="text-[11px] text-ink-3">
              {meta.cached ? 'Cached result' : `Computed in ${(meta.durationMs / 1000).toFixed(1)} s`} · {meta.disclaimer}
            </p>
          </div>
        )}
      </Card>

      {scan.error && !scan.data ? (
        <Card>
          <ErrorState error={scan.error} onRetry={() => void scan.refetch()} />
        </Card>
      ) : (
        <>
          {scan.isLoading && <p className="flex items-center gap-2 text-sm text-ink-3"><Spinner className="size-4" /> Analysing every listed stock…</p>}
          <div className={cn('grid gap-5 lg:grid-cols-2', scan.isPlaceholderData && 'opacity-60')}>
            {LISTS.slice(0, 2).map((l) => <ListCard key={l.id} title={l.title} hint={l.hint} list={scan.data?.data[l.id]} loading={scan.isLoading} />)}
          </div>
          <div className={cn('grid gap-5 lg:grid-cols-3', scan.isPlaceholderData && 'opacity-60')}>
            {LISTS.slice(2).map((l) => <ListCard key={l.id} title={l.title} hint={l.hint} list={scan.data?.data[l.id]} loading={scan.isLoading} />)}
          </div>
        </>
      )}
    </div>
  );
}
