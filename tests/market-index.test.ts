import { describe, expect, it } from 'vitest';
import { applyIndexUpdate, nptDate, withTodayCandle, type IndexSnapshot, type IndexState } from '../src/features/market-index/lib';

const snapshot = (value: number): IndexSnapshot => ({
  name: 'NEPSE Index',
  value,
  previousClose: 2000,
  change: value - 2000,
  changePercent: null,
  high: null,
  low: null,
  fiftyTwoWeekHigh: null,
  fiftyTwoWeekLow: null,
  asOf: '2024-06-12T06:00:00.000Z',
  marketOpen: true,
});

const T = Date.parse('2024-06-12T05:30:00Z') / 1000;
const state = (...values: number[]): IndexState => ({ snapshot: snapshot(values.at(-1) ?? 0), points: values.map((value, i) => ({ time: T + i * 10, value })) });

describe('applyIndexUpdate', () => {
  it('appends a newer point and replaces the snapshot', () => {
    const next = applyIndexUpdate(state(2001, 2002), { snapshot: snapshot(2003), point: { time: T + 20, value: 2003 } });
    expect(next.points.map((p) => p.value)).toEqual([2001, 2002, 2003]);
    expect(next.snapshot?.value).toBe(2003);
  });

  it('replaces the last point instead of going back in time', () => {
    const next = applyIndexUpdate(state(2001, 2002), { snapshot: snapshot(2005), point: { time: T + 5, value: 2005 } });
    expect(next.points).toEqual([{ time: T, value: 2001 }, { time: T + 10, value: 2005 }]);
  });

  it('starts a new series on a new trading day and keeps points for snapshot-only updates', () => {
    const tomorrow = T + 86_400;
    expect(applyIndexUpdate(state(2001), { snapshot: snapshot(2010), point: { time: tomorrow, value: 2010 } }).points).toEqual([{ time: tomorrow, value: 2010 }]);
    expect(applyIndexUpdate(state(2001, 2002), { snapshot: snapshot(2002), point: null }).points).toHaveLength(2);
  });

  it('uses the Kathmandu calendar date', () => {
    expect(nptDate(Date.parse('2024-06-12T18:30:00Z') / 1000)).toBe('2024-06-13');
  });
});

describe('withTodayCandle', () => {
  const day = (time: string, close: number) => ({ time, open: close, high: close, low: close, close, volume: 1, turnover: 1 });
  const history = [day('2024-06-10', 1990), day('2024-06-11', 2000)];
  const snap = { ...snapshot(2020), high: 2050, low: 1995 };
  const t = Math.floor(Date.parse('2024-06-12T05:20:00Z') / 1000);

  it('adds the live session as the last candle, opening at the first intraday point', () => {
    const out = withTodayCandle(history, snap, [{ time: t, value: 2005 }]);
    expect(out).toHaveLength(3);
    expect(out[2]).toEqual({ time: '2024-06-12', open: 2005, high: 2050, low: 1995, close: 2020, volume: null, turnover: null });
  });

  it('opens at the previous close when there are no intraday points', () => {
    expect(withTodayCandle(history, snap, []).at(-1)?.open).toBe(2000);
  });

  it('leaves the history alone once it already has the session', () => {
    expect(withTodayCandle([...history, day('2024-06-12', 2018)], snap, [])).toHaveLength(3);
    expect(withTodayCandle(history, null, [])).toHaveLength(2);
  });
});
