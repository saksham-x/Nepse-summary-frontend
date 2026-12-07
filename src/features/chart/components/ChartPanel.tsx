import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { Skeleton, Spinner } from '@/components/ui/Spinner';
import { Code, EmptyState, ErrorState } from '@/components/ui/States';
import { useCandleHistory } from '@/features/market-data/api';
import { usePreferences } from '@/features/preferences/preferences-context';
import { isDateString, kathmanduToday, presetFrom, RANGE_PRESETS, type RangeChoice, type RangePreset } from '@/lib/dates';
import { describeError } from '@/lib/error-messages';
import { formatInstantNpt } from '@/lib/format';
import { INTERVALS, type HistoryStatus, type IndicatorType, type Interval } from '@/types/api';
import { useIndicatorSeries } from '../hooks/use-indicator-series';
import { enabledIndicators, indicatorTitle } from '../lib/indicators';
import { mergePages } from '../lib/merge';
import { CandleTable } from './CandleTable';
import { ChartToolbar } from './ChartToolbar';
import { IndicatorSettingsPanel } from './IndicatorSettingsPanel';
import { PriceChart, type ChartType } from './PriceChart';

const CHART_TYPES = ['candles', 'line'] as const;

function pick<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return value !== null && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function ChartPanel({ symbol }: { symbol: string }) {
  const [params, setParams] = useSearchParams();
  const interval = pick<Interval>(params.get('interval'), INTERVALS, '1d');
  const today = kathmanduToday();
  const customFrom = params.get('from');
  const customTo = params.get('to');
  const isCustom = isDateString(customFrom) && isDateString(customTo) && customFrom <= customTo;
  const preset = pick<RangePreset>(params.get('range'), RANGE_PRESETS, 'ALL');
  const range: RangeChoice = isCustom ? 'CUSTOM' : preset;
  const chartType = pick<ChartType>(params.get('type'), CHART_TYPES, 'candles');
  const [view, setView] = useState<'chart' | 'table'>('chart');

  /** Sets several URL params at once; a value equal to its fallback (or null) removes the param. */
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
  const setParam = (key: string, value: string, fallback: string) => setUrl({ [key]: [value, fallback] });
  const choosePreset = (r: RangePreset) => setUrl({ range: [r, 'ALL'], from: [null], to: [null] });
  const chooseDates = (f: string, t: string) => setUrl({ range: [null], from: [f], to: [t] });

  const from = useMemo(() => (isCustom ? customFrom : presetFrom(preset, today)), [isCustom, customFrom, preset, today]);
  // An open-ended range keeps today's live candle in view; a custom range that ends today does too.
  const to = isCustom && customTo < today ? customTo : undefined;
  const history = useCandleHistory({ symbol, interval, from, to });
  const pages = history.data?.pages;
  const candles = useMemo(() => mergePages(pages?.map((p) => p.data) ?? []), [pages]);
  const newestMeta = pages?.[0]?.meta;

  const { indicators: settings, setIndicators } = usePreferences();
  const types = enabledIndicators(settings);
  const series = useIndicatorSeries({
    symbol,
    interval,
    from,
    to,
    pageParams: (history.data?.pageParams ?? []) as (string | undefined)[],
    types,
    settings,
  });
  const titles = useMemo(
    () => Object.fromEntries((['sma', 'ema', 'rsi', 'macd'] as IndicatorType[]).map((t) => [t, indicatorTitle(t, settings)])) as Record<IndicatorType, string>,
    [settings],
  );

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = history;
  const loadOlder = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const body = (() => {
    if (history.isLoading) {
      return (
        <div className="relative m-4">
          <Skeleton className="h-[440px]" />
          <span className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-2"><Spinner /> Loading chart…</span>
        </div>
      );
    }
    if (history.error && !pages) return <ErrorState error={history.error} onRetry={() => void history.refetch()} />;
    if (newestMeta?.dataStatus === 'NO_DATA') {
      return (
        <EmptyState title={`No candles stored for ${symbol} yet`}>
          The API imports the last year of daily candles from NEPSE when a chart is opened. If that failed, run{' '}
          <Code>npm run history -- --symbols {symbol}</Code> in nepse-api, or import older history from a CSV with <Code>npm run backfill</Code>.
        </EmptyState>
      );
    }
    if (newestMeta?.dataStatus === 'NO_DATA_IN_RANGE') {
      return (
        <EmptyState title="No candles in the selected range">
          <button type="button" className="text-accent underline" onClick={() => choosePreset('ALL')}>
            Show all history
          </button>
        </EmptyState>
      );
    }
    if (view === 'table') {
      return <CandleTable candles={candles} hasMore={!!hasNextPage} isLoadingOlder={isFetchingNextPage} onLoadOlder={loadOlder} />;
    }
    return (
      <PriceChart
        candles={candles}
        indicators={series}
        titles={titles}
        chartType={chartType}
        viewKey={`${symbol}|${interval}|${range}|${from ?? ''}|${to ?? ''}`}
        initialBars={range === 'ALL' ? 150 : Number.MAX_SAFE_INTEGER}
        hasMore={!!hasNextPage}
        isLoadingOlder={isFetchingNextPage}
        onLoadOlder={loadOlder}
      />
    );
  })();

  const notices = series.flatMap((s) => {
    const out: string[] = [];
    if (s.error) out.push(`${titles[s.type]}: ${describeError(s.error).description}`);
    else if (s.insufficientHistory) out.push(`${titles[s.type]}: not enough history yet (needs more than ${s.warmupBars} ${interval} candles).`);
    return out;
  });

  return (
    <Card>
      <div className="space-y-3 border-b border-line px-4 py-3">
        <ChartToolbar
          interval={interval}
          onInterval={(v) => setParam('interval', v, '1d')}
          range={range}
          onRange={choosePreset}
          from={from ?? candles[0]?.time ?? ''}
          to={to ?? today}
          today={today}
          onDates={chooseDates}
          chartType={chartType}
          onChartType={(v) => setParam('type', v, 'candles')}
          view={view}
          onView={setView}
        />
        <IndicatorSettingsPanel value={settings} onChange={setIndicators} />
      </div>

      {/* Reloading after a live update or the refresh button: keep the chart, show that it's updating. */}
      <div className="relative">
        {history.isFetching && !history.isLoading && !isFetchingNextPage && (
          <span className="absolute top-2 right-24 z-10 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-1/90 px-2 py-0.5 text-[11px] text-ink-2 shadow-sm">
            <Spinner className="size-3" label="Updating chart" /> Updating…
          </span>
        )}
        {body}
      </div>

      <div className="space-y-1 border-t border-line px-4 py-2 text-[11px] text-ink-3">
        {notices.map((n) => (
          <p key={n} className="text-ink-2"><span aria-hidden className="mr-1 font-bold text-warning">!</span>{n}</p>
        ))}
        <HistoryNote status={newestMeta?.history} />
        {to && <p>Showing up to {to}; live prices appear when the range reaches today.</p>}
        {history.error && pages && <p className="text-ink-2">Loading more candles failed: {describeError(history.error).description}</p>}
        <p>
          {candles.length} candles loaded{hasNextPage ? ' · scroll left for older history' : ''} · Prices unadjusted for corporate actions ·
          {interval === '1d' ? ' Daily sessions' : interval === '1w' ? ' Weekly, aggregated from daily (Sun–Sat)' : ' Monthly, aggregated from daily'} ·
          Dates on the Nepal trading calendar · Source {newestMeta?.source ?? 'nepalstock.com.np'}
          {newestMeta?.lastSuccessfulSyncAt ? ` · Last sync ${formatInstantNpt(newestMeta.lastSuccessfulSyncAt)}` : ''}
        </p>
        <p>Indicators are descriptive statistics, not buy or sell recommendations.</p>
      </div>
    </Card>
  );
}

function HistoryNote({ status }: { status: HistoryStatus | undefined }) {
  if (!status || status.state === 'off') return null;
  if (status.state === 'pending') return <p className="inline-flex items-center gap-1.5 text-ink-2"><Spinner className="size-3" label="Importing history" /> Importing the last year of daily candles from NEPSE…</p>;
  if (status.state === 'failed') return <p className="text-ink-2"><span aria-hidden className="mr-1 font-bold text-warning">!</span>Could not import daily history from NEPSE just now ({status.errorCode}); showing stored candles.</p>;
  const changed = status.inserted + status.updated;
  return (
    <p>
      Daily history from NEPSE{status.oldest && status.newest ? ` (${status.oldest} to ${status.newest})` : ''}, checked {formatInstantNpt(status.importedAt)}
      {changed > 0 ? ` · ${changed} session${changed === 1 ? '' : 's'} filled in` : ''}
    </p>
  );
}
