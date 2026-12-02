const positiveInt = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/+$/, ''),
  quotePollMs: positiveInt(import.meta.env.VITE_QUOTE_POLL_MS, 60_000),
  socketUrl: (import.meta.env.VITE_SOCKET_URL || '').replace(/\/+$/, ''),
  adminAppUrl: (import.meta.env.VITE_ADMIN_APP_URL || 'http://localhost:5174').replace(/\/+$/, ''),
  candlePageSize: 500,
} as const;
