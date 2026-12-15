export const INTERVALS = ['1d', '1w', '1mo'] as const;
export type Interval = (typeof INTERVALS)[number];

export interface ApiSuccess<TData, TMeta = undefined> {
  data: TData;
  meta: TMeta;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { issues?: { path: string; message: string }[] } & Record<string, unknown>;
    requestId?: string;
  };
}

export interface Health {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  uptimeSeconds: number;
  lastSuccessfulSyncAt?: string | null;
}

export interface InstrumentSummary {
  symbol: string;
  name: string | null;
  sector: string | null;
  instrumentType: string | null;
}

export interface InstrumentDetails extends InstrumentSummary {
  isActive: boolean;
  lastSyncedAt: string | null;
  dailyCandles: { count: number; firstDate: string | null; lastDate: string | null };
  supportedIntervals: Interval[];
}

export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  provisional: boolean;
}

export type DataStatus = 'OK' | 'NO_DATA_IN_RANGE' | 'NO_DATA';

export interface SeriesMeta {
  symbol: string;
  interval: Interval;
  source: string;
  adjusted: boolean;
  timezone: string;
  timeFormat: string;
  count: number;
  hasMore: boolean;
  nextBefore: string | null;
  dataStatus: DataStatus;
  latestCandleProvisional: boolean;
  instrumentLastSyncedAt: string | null;
  lastSuccessfulSyncAt: string | null;
}

export type HistoryStatus =
  | { state: 'off' }
  | { state: 'fresh' | 'imported'; importedAt: string; oldest: string | null; newest: string | null; inserted: number; updated: number }
  | { state: 'pending' }
  | { state: 'failed'; errorCode: string };

export type CandlesResponse = ApiSuccess<Candle[], SeriesMeta & { format: 'ohlcv'; history?: HistoryStatus }>;

export interface Quote {
  symbol: string;
  businessDate: string;
  lastTradedPrice: number;
  previousClose: number | null;
  change: number | null;
  changePercent: number | null;
  totalTradedQuantity: number | null;
  totalTrades: number | null;
  fiftyTwoWeekHigh: number | null;
  fiftyTwoWeekLow: number | null;
  sourceUpdatedAt: string | null;
  fetchedAt: string;
}

export interface QuoteMeta {
  source: string;
  freshness: {
    fetchedAt: string;
    ageSeconds: number;
    maxAgeSeconds: number;
    isStale: boolean;
    marketOpenAtFetch: boolean;
  };
  refresh: { attempted: boolean; succeeded?: boolean; errorCode?: string };
}

export type QuoteResponse = ApiSuccess<Quote, QuoteMeta>;

export type IndicatorType = 'sma' | 'ema' | 'rsi' | 'macd';

export interface ValuePoint {
  time: string;
  value: number;
}

export interface MacdPoint {
  time: string;
  macd: number;
  signal: number;
  histogram: number;
}

export interface IndicatorMeta extends SeriesMeta {
  indicator: IndicatorType;
  params: Record<string, number>;
  warmupBars: number;
  historyBars?: number;
  insufficientHistory: boolean;
  precision?: number;
}

export type IndicatorResponse = ApiSuccess<(ValuePoint | MacdPoint)[], IndicatorMeta>;

export type SignalLabel = 'STRONG_BUY' | 'BUY' | 'HOLD' | 'SELL' | 'STRONG_SELL';
export type SignalVote = -1 | 0 | 1;

export interface SignalRule {
  id: string;
  name: string;
  group: 'trend' | 'momentum' | 'confirmation';
  weight: number;
  available: boolean;
  vote: SignalVote;
  note: string;
}

export interface SignalWarning {
  code: 'INSUFFICIENT_DATA' | 'LIMITED_HISTORY' | 'PRICE_ADJUSTMENT' | 'THIN_TRADING' | 'STALE_DATA';
  message: string;
}

export interface SignalEvaluation {
  signal: SignalLabel | null;
  score: number | null;
  asOf: string | null;
  close: number | null;
  coverage: number;
  barsUsed: number;
  counts: { bullish: number; neutral: number; bearish: number; unavailable: number };
  rules: SignalRule[];
  levels: { atr14: number; atrPercent: number; stopLoss: number } | null;
  adjustments: { exDate: string; kind: 'BONUS' | 'RIGHT'; label: string; factor: number }[];
  warnings: SignalWarning[];
}

export type SignalsResponse = ApiSuccess<
  SignalEvaluation,
  { symbol: string; interval: '1d'; source: string; adjusted: boolean; basis: 'closed-sessions'; excludedProvisional: number; historyBars: number; disclaimer: string }
>;

export type ScanList = 'buy' | 'holdNearBuy' | 'hold' | 'holdNearSell' | 'sell';
export type ScanSkipReason = 'INSUFFICIENT_DATA' | 'PRICE_ADJUSTMENT' | 'NOT_TRADED_RECENTLY' | 'LOW_LIQUIDITY' | 'LIMITED_HISTORY';

export interface ScanRow {
  symbol: string;
  name: string | null;
  sector: string | null;
  signal: SignalLabel;
  score: number;
  previousSignal: SignalLabel | null;
  previousScore: number | null;
  changed: boolean;
  close: number;
  changePercent: number | null;
  avgTurnover: number;
  activeSessions: number;
  counts: SignalEvaluation['counts'];
  adjustments: { exDate: string; label: string }[];
  truncated: boolean;
  coverage: number;
  reasons: string[];
  against: string[];
}

export interface ScanMeta {
  asOf: string | null;
  source: string;
  interval: '1d';
  sector: string | null;
  sectors: string[];
  scanned: number;
  ranked: number;
  changedToday: number;
  skipped: { total: number; byReason: Record<ScanSkipReason, number>; items: { symbol: string; reason: ScanSkipReason; detail: string }[] };
  thresholds: { minTurnover: number; defaultMinTurnover: number; turnoverPresets: number[]; minActiveSessions: number; window: number };
  adjustedStocks: number;
  computedAt: string;
  durationMs: number;
  cached: boolean;
  disclaimer: string;
}

export type SignalScanResponse = ApiSuccess<Record<ScanList, { total: number; items: ScanRow[] }>, ScanMeta>;
