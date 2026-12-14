import type { Candle } from '@/types/api';

export interface RangeSummary {
  sessions: number;
  first: Candle;
  last: Candle;
  change: number;
  changePercent: number;
  high: { value: number; time: string };
  low: { value: number; time: string };
  totalVolume: number;
  averageVolume: number;
}

export function summarize(candles: readonly Candle[]): RangeSummary | null {
  const first = candles[0];
  const last = candles[candles.length - 1];
  if (!first || !last) return null;
  let high = { value: first.high, time: first.time };
  let low = { value: first.low, time: first.time };
  let totalVolume = 0;
  for (const c of candles) {
    if (c.high > high.value) high = { value: c.high, time: c.time };
    if (c.low < low.value) low = { value: c.low, time: c.time };
    totalVolume += c.volume;
  }
  const change = last.close - first.open;
  return {
    sessions: candles.length,
    first,
    last,
    change,
    changePercent: first.open ? (change / first.open) * 100 : 0,
    high,
    low,
    totalVolume,
    averageVolume: totalVolume / candles.length,
  };
}

export function candlesToCsv(symbol: string, candles: readonly Candle[]): string {
  const rows = candles.map((c) => [symbol, c.time, c.open, c.high, c.low, c.close, c.volume, c.provisional ? 'provisional' : 'final'].join(','));
  return ['symbol,date,open,high,low,close,volume,status', ...rows].join('\n');
}
