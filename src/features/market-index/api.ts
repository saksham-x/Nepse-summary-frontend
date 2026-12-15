import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';
import type { ApiSuccess } from '@/types/api';
import type { IndexDailyCandle } from './lib';

export type IndexHistoryResponse = ApiSuccess<
  IndexDailyCandle[],
  { index: string; interval: '1d'; source: string; count: number; from: string | null; to: string | null; fetchedAt: string; stale: boolean }
>;

export function useIndexHistory(enabled = true) {
  return useQuery({
    queryKey: ['market-index', 'history'],
    queryFn: ({ signal }) => apiGet<IndexHistoryResponse>('/market-index/history', { signal }),
    staleTime: 10 * 60_000,
    enabled,
  });
}
