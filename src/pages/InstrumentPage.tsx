import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Card } from '@/components/ui/Card';
import { ErrorState } from '@/components/ui/States';
import { Tabs } from '@/components/ui/Tabs';
import { ChartPanel } from '@/features/chart/components/ChartPanel';
import { PriceHistoryPanel } from '@/features/chart/components/PriceHistoryPanel';
import { pick, useChartRange } from '@/features/chart/hooks/use-chart-range';
import { useSymbolCandles } from '@/features/chart/hooks/use-symbol-candles';
import { useInstrument } from '@/features/instruments/api';
import { OverviewPanel } from '@/features/instruments/components/OverviewPanel';
import { QuoteCard } from '@/features/market-data/components/QuoteCard';
import { useLiveSymbol } from '@/features/market-data/use-live-symbol';
import { SignalCard } from '@/features/signals/components/SignalCard';
import { ApiError } from '@/lib/api-client';

const TABS = ['chart', 'history', 'overview'] as const;
type Tab = (typeof TABS)[number];

function useSymbolParam(): string {
  const params = useParams();
  const raw = params['*'] ?? '';
  try {
    return decodeURIComponent(raw).toUpperCase();
  } catch {
    return raw.toUpperCase();
  }
}

export function InstrumentPage() {
  const symbol = useSymbolParam();
  const instrument = useInstrument(symbol);
  const live = useLiveSymbol(symbol);
  const range = useChartRange();
  const candles = useSymbolCandles(symbol, range);
  const tab = pick<Tab>(range.params.get('tab'), TABS, 'chart');

  useEffect(() => {
    document.title = `${symbol} · Mero Investment`;
    return () => {
      document.title = 'Mero Investment';
    };
  }, [symbol]);

  if (instrument.error) {
    const unknown = instrument.error instanceof ApiError && instrument.error.code === 'INSTRUMENT_NOT_FOUND';
    return (
      <Card>
        <ErrorState error={instrument.error} onRetry={unknown ? undefined : () => void instrument.refetch()} />
        {unknown && (
          <p className="pb-8 text-center text-sm">
            <Link to="/" className="text-accent underline">Back to all instruments</Link>
          </p>
        )}
      </Card>
    );
  }

  const sessions = instrument.data?.dailyCandles.count;
  return (
    <div className="space-y-5">
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <QuoteCard symbol={symbol} instrument={instrument.data} live={live.status} market={live.market} />
        <SignalCard symbol={symbol} />
      </div>
      <Tabs<Tab>
        label={`${symbol} sections`}
        value={tab}
        onChange={(t) => range.setUrl({ tab: [t, 'chart'] })}
        tabs={[
          { value: 'chart', label: 'Chart' },
          { value: 'history', label: 'Price history', hint: sessions ? sessions.toLocaleString('en-IN') : undefined },
          { value: 'overview', label: 'Overview' },
        ]}
      >
        {tab === 'chart' && <ChartPanel symbol={symbol} r={range} data={candles} />}
        {tab === 'history' && <PriceHistoryPanel symbol={symbol} r={range} data={candles} />}
        {tab === 'overview' && <OverviewPanel symbol={symbol} instrument={instrument.data} market={live.market} />}
      </Tabs>
    </div>
  );
}
