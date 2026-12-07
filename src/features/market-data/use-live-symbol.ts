import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getSocket, type SocketAck } from '@/lib/socket';
import type { Candle, Quote, QuoteResponse } from '@/types/api';
import { getQuote } from './api';

export type LiveStatus = 'connecting' | 'live' | 'reconnecting' | 'error';

interface MarketStatus {
  isOpen: boolean;
  rawStatus: string;
  asOf: string | null;
  asOfDate: string | null;
}

interface LiveSnapshot {
  symbol: string;
  quote: Quote | null;
  candle: Candle | null;
}

/** Everything the chart draws for a symbol: candles at every interval and range, and indicators. */
const chartKeys = (symbol: string) => [['candles', symbol], ['indicator', symbol]] as const;

/**
 * Subscribes to the server's live feed for one symbol. While the market is open
 * the server polls NEPSE about every 10 s and pushes a snapshot when anything
 * changes; this writes it straight into the quote cache and reloads the chart
 * when the session's candle moved. The quote's REST polling stays on as a fallback.
 */
export function useLiveSymbol(symbol: string) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<LiveStatus>('connecting');
  const [market, setMarket] = useState<MarketStatus | null>(null);
  const [lastUpdateAt, setLastUpdateAt] = useState<Date | null>(null);
  const lastCandle = useRef<string | null>(null);

  useEffect(() => {
    const socket = getSocket();
    let active = true;
    lastCandle.current = null;

    const apply = (snap: LiveSnapshot, marketOpen?: boolean) => {
      if (snap.symbol !== symbol) return;
      if (snap.quote) {
        const quote = snap.quote;
        qc.setQueryData<QuoteResponse>(['quote', symbol], (prev) => ({
          data: quote,
          meta: {
            source: prev?.meta.source ?? 'nepalstock.com.np',
            freshness: {
              fetchedAt: quote.fetchedAt,
              ageSeconds: Math.max(0, Math.round((Date.now() - Date.parse(quote.fetchedAt)) / 1000)),
              maxAgeSeconds: prev?.meta.freshness.maxAgeSeconds ?? 300,
              isStale: false,
              marketOpenAtFetch: marketOpen ?? prev?.meta.freshness.marketOpenAtFetch ?? false,
            },
            refresh: { attempted: false },
          },
        }));
        setLastUpdateAt(new Date());
      }
      const candleKey = snap.candle ? JSON.stringify(snap.candle) : null;
      if (lastCandle.current !== null && candleKey !== lastCandle.current) {
        for (const key of chartKeys(symbol)) void qc.invalidateQueries({ queryKey: key });
      }
      lastCandle.current = candleKey;
    };

    const subscribe = async () => {
      try {
        const res = (await socket.timeout(10_000).emitWithAck('subscribe', { symbols: [symbol] })) as SocketAck<{ snapshots: LiveSnapshot[]; market: MarketStatus | null }>;
        if (!active) return;
        if (!res.ok) {
          setStatus('error');
          return;
        }
        if (res.data.market) setMarket(res.data.market);
        const snap = res.data.snapshots.find((s) => s.symbol === symbol);
        // The first snapshot only sets the baseline; the REST quote already has this data.
        if (snap) lastCandle.current = snap.candle ? JSON.stringify(snap.candle) : null;
        setStatus('live');
      } catch {
        if (active) setStatus(socket.connected ? 'error' : 'reconnecting');
      }
    };
    const onSnapshot = (snap: LiveSnapshot) => apply(snap, undefined);
    const onMarket = (m: MarketStatus) => setMarket(m);
    const onDisconnect = () => setStatus('reconnecting');
    const onConnectError = () => setStatus((s) => (s === 'connecting' ? 'connecting' : 'reconnecting'));

    socket.on('connect', subscribe);
    socket.on('snapshot', onSnapshot);
    socket.on('market', onMarket);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    if (socket.connected) void subscribe();

    return () => {
      active = false;
      socket.off('connect', subscribe);
      socket.off('snapshot', onSnapshot);
      socket.off('market', onMarket);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.emit('unsubscribe', { symbols: [symbol] }, () => undefined);
    };
  }, [qc, symbol]);

  return { status, market, lastUpdateAt };
}

/**
 * The refresh button: asks the API to fetch this symbol from NEPSE now, then
 * reloads the quote, the chart and the sync badge.
 */
export function useRefreshSymbol(symbol: string) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => getQuote(symbol, undefined, true),
    onSuccess: async (res) => {
      qc.setQueryData(['quote', symbol], res);
      await Promise.all([...chartKeys(symbol).map((key) => qc.invalidateQueries({ queryKey: key })), qc.invalidateQueries({ queryKey: ['health'] })]);
    },
  });
  const refresh = useCallback(() => mutation.mutate(), [mutation]);
  return { refresh, isRefreshing: mutation.isPending, error: mutation.error, result: mutation.data };
}
