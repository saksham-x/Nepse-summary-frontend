import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api-client';
import type { Health } from '@/types/api';

export const getHealth = (signal?: AbortSignal) =>
  apiGet<{ data: Health }>('/health', { signal, acceptStatuses: [503] }).then((r) => r.data);

export function useHealth() {
  return useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 60_000,
    retry: false,
  });
}
