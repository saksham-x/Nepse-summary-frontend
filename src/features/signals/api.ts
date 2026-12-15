import { useQuery } from '@tanstack/react-query';
import { apiGet, symbolPath } from '@/lib/api-client';
import type { SignalScanResponse, SignalsResponse } from '@/types/api';

export const signalsQueryKey = (symbol: string) => ['signals', symbol] as const;

export const getSignals = (symbol: string, signal?: AbortSignal) => apiGet<SignalsResponse>(`/signals/${symbolPath(symbol)}`, { signal });

export function useSignals(symbol: string) {
  return useQuery({
    queryKey: signalsQueryKey(symbol),
    queryFn: ({ signal }) => getSignals(symbol, signal),
    staleTime: 5 * 60_000,
  });
}

export interface ScanFilters {
  sector?: string;
  /** Minimum average daily turnover in NPR; the server default applies when omitted. */
  minTurnover?: number;
}

export const getSignalScan = (f: ScanFilters, signal?: AbortSignal) =>
  apiGet<SignalScanResponse>('/signals/scan', { params: { sector: f.sector, minTurnover: f.minTurnover }, signal });

export function useSignalScan(f: ScanFilters) {
  return useQuery({
    queryKey: ['signals-scan', f.sector ?? 'all', f.minTurnover ?? 'default'],
    queryFn: ({ signal }) => getSignalScan(f, signal),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}
