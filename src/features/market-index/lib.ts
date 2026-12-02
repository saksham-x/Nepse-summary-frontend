export interface IndexSnapshot {
  name: string;
  value: number;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  high: number | null;
  low: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  asOf: string;
  marketOpen: boolean;
}

export interface IndexPoint {
  time: number;
  value: number;
}

export interface IndexState {
  snapshot: IndexSnapshot | null;
  points: IndexPoint[];
}

export interface IndexUpdate {
  snapshot: IndexSnapshot;
  point: IndexPoint | null;
}

export const NPT_OFFSET_SECONDS = (5 * 60 + 45) * 60;

export const nptDate = (seconds: number): string => new Date((seconds + NPT_OFFSET_SECONDS) * 1000).toISOString().slice(0, 10);

export function applyIndexUpdate(state: IndexState, update: IndexUpdate): IndexState {
  const { point } = update;
  if (!point) return { ...state, snapshot: update.snapshot };
  const last = state.points[state.points.length - 1];
  if (!last || nptDate(last.time) !== nptDate(point.time)) return { snapshot: update.snapshot, points: [point] };
  if (point.time <= last.time) return { snapshot: update.snapshot, points: [...state.points.slice(0, -1), { ...point, time: last.time }] };
  return { snapshot: update.snapshot, points: [...state.points, point] };
}

export interface IndexCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export const INDEX_CANDLE_SECONDS = 5 * 60;

export function toIndexCandles(points: readonly IndexPoint[], bucketSeconds = INDEX_CANDLE_SECONDS): IndexCandle[] {
  const candles: IndexCandle[] = [];
  for (const p of points) {
    const time = p.time - (p.time % bucketSeconds);
    const last = candles[candles.length - 1];
    if (last && last.time === time) {
      last.high = Math.max(last.high, p.value);
      last.low = Math.min(last.low, p.value);
      last.close = p.value;
    } else {
      const open = last?.close ?? p.value;
      candles.push({ time, open, high: Math.max(open, p.value), low: Math.min(open, p.value), close: p.value });
    }
  }
  return candles;
}
