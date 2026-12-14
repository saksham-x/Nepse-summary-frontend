import { useCallback, useMemo } from 'react';
import { useCandleHistory } from '@/features/market-data/api';
import { mergePages } from '../lib/merge';
import type { ChartRange } from './use-chart-range';

export function useSymbolCandles(symbol: string, r: ChartRange) {
  const history = useCandleHistory({ symbol, interval: r.interval, from: r.from, to: r.to });
  const pages = history.data?.pages;
  const candles = useMemo(() => mergePages(pages?.map((p) => p.data) ?? []), [pages]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = history;
  const loadOlder = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  return { history, candles, meta: pages?.[0]?.meta, hasMore: !!hasNextPage, isLoadingOlder: isFetchingNextPage, loadOlder };
}

export type SymbolCandles = ReturnType<typeof useSymbolCandles>;
