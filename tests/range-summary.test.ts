import { describe, expect, it } from 'vitest';
import { candlesToCsv, summarize } from '../src/features/chart/lib/range-summary';
import type { Candle } from '../src/types/api';

const c = (time: string, open: number, high: number, low: number, close: number, volume: number): Candle => ({ time, open, high, low, close, volume, provisional: false });
const candles = [c('2026-12-01', 380, 389, 378.1, 386.9, 300), c('2026-12-02', 387, 390, 380, 384, 100), c('2026-12-03', 381.5, 384, 375, 379, 200)];

describe('summarize', () => {
  it('measures change from the first open to the last close, with extremes and volume', () => {
    const s = summarize(candles)!;
    expect(s.sessions).toBe(3);
    expect(s.change).toBeCloseTo(-1);
    expect(s.changePercent).toBeCloseTo(-0.263, 2);
    expect(s.high).toEqual({ value: 390, time: '2026-12-02' });
    expect(s.low).toEqual({ value: 375, time: '2026-12-03' });
    expect(s.totalVolume).toBe(600);
    expect(s.averageVolume).toBe(200);
  });
  it('returns null for no candles', () => expect(summarize([])).toBeNull());
});

describe('candlesToCsv', () => {
  it('writes a header and one row per candle', () => {
    expect(candlesToCsv('PHCL', candles.slice(0, 1))).toBe('symbol,date,open,high,low,close,volume,status\nPHCL,2026-12-01,380,389,378.1,386.9,300,final');
  });
});
