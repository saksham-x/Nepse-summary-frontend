import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { config } from '@/config/env';
import { apiGet, symbolPath } from '@/lib/api-client';
import type { CandlesResponse, Interval, QuoteResponse } from '@/types/api';

export interface CandleQuery {
  symbol: string;
  interval: Interval;
  from?: string;
  to?: string;
  limit?: number;
}

export const getCandles = (q: CandleQuery & { before?: string }, signal?: AbortSignal) =>
  apiGet<CandlesResponse>(`/market-data/${symbolPath(q.symbol)}/candles`, {
    params: { interval: q.interval, from: q.from, to: q.to, before: q.before, limit: q.limit ?? config.candlePageSize },
    signal,
  });

/** `refresh` asks the API to fetch the symbol from NEPSE before answering (the refresh button). */
export const getQuote = (symbol: string, signal?: AbortSignal, refresh = false) =>
  apiGet<QuoteResponse>(`/market-data/${symbolPath(symbol)}/quote`, { params: { refresh: refresh || undefined }, signal });

export const candleQueryKey = (q: CandleQuery) => ['candles', q.symbol, q.interval, q.from ?? 'all', q.to ?? 'now', q.limit ?? config.candlePageSize] as const;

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
