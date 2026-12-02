import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { config } from '@/config/env';
import { apiGet, symbolPath } from '@/lib/api-client';
import type { CandlesResponse, Interval, QuoteResponse } from '@/types/api';

export interface CandleQuery {
  symbol: string;
  interval: Interval;
  from?: string;
  limit?: number;
}

export const getCandles = (q: CandleQuery & { before?: string }, signal?: AbortSignal) =>
  apiGet<CandlesResponse>(`/market-data/${symbolPath(q.symbol)}/candles`, {
    params: { interval: q.interval, from: q.from, before: q.before, limit: q.limit ?? config.candlePageSize },
    signal,
  });

export const getQuote = (symbol: string, signal?: AbortSignal) =>
  apiGet<QuoteResponse>(`/market-data/${symbolPath(symbol)}/quote`, { signal });

export const candleQueryKey = (q: CandleQuery) => ['candles', q.symbol, q.interval, q.from ?? 'all', q.limit ?? config.candlePageSize] as const;

export function useCandleHistory(q: CandleQuery) {
  return useInfiniteQuery({
    queryKey: candleQueryKey(q),
    queryFn: ({ pageParam, signal }) => getCandles({ ...q, before: pageParam }, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.meta.hasMore && last.meta.nextBefore ? last.meta.nextBefore : undefined),
    staleTime: 60_000,
  });
}

export function useQuote(symbol: string) {
  return useQuery({
    queryKey: ['quote', symbol],
    queryFn: ({ signal }) => getQuote(symbol, signal),
    refetchInterval: config.quotePollMs,
    staleTime: 15_000,
  });
}
