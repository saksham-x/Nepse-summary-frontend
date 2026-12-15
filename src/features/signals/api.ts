import { useQuery } from '@tanstack/react-query';
import { apiGet, symbolPath } from '@/lib/api-client';
import type { SignalsResponse } from '@/types/api';

export const signalsQueryKey = (symbol: string) => ['signals', symbol] as const;

export const getSignals = (symbol: string, signal?: AbortSignal) => apiGet<SignalsResponse>(`/signals/${symbolPath(symbol)}`, { signal });

export function useSignals(symbol: string) {
  return useQuery({
    queryKey: signalsQueryKey(symbol),
    queryFn: ({ signal }) => getSignals(symbol, signal),
    staleTime: 5 * 60_000,
  });
}
