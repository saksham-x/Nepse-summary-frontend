import { useId, useState } from 'react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Spinner';
import { ErrorState } from '@/components/ui/States';
import { chartColors } from '@/features/chart/lib/chart-theme';
import { usePreferences } from '@/features/preferences/preferences-context';
import { cn } from '@/lib/cn';
import { formatPrice, formatTradeDate } from '@/lib/format';
import type { SignalEvaluation, SignalLabel, SignalRule } from '@/types/api';
import { useSignals } from '../api';

export const SIGNAL_LABEL: Record<SignalLabel, string> = {
  STRONG_BUY: 'Strong buy',
  BUY: 'Buy',
  HOLD: 'Hold',
  SELL: 'Sell',
  STRONG_SELL: 'Strong sell',
};

const GROUP_NAME: Record<SignalRule['group'], string> = { trend: 'Trend', momentum: 'Momentum', confirmation: 'Volume & volatility' };

export function useSignalColors() {
  const { resolvedTheme, candleScheme } = usePreferences();
  const c = chartColors(resolvedTheme, candleScheme);
  return { up: c.up, down: c.down, hold: 'var(--warning)', muted: c.textMuted };
}

export function signalTone(label: SignalLabel | null, colors: ReturnType<typeof useSignalColors>) {
  if (label === 'BUY' || label === 'STRONG_BUY') return colors.up;
  if (label === 'SELL' || label === 'STRONG_SELL') return colors.down;
  if (label === 'HOLD') return colors.hold;
  return colors.muted;
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  const pct = (score + 100) / 2;
  return (
    <div>
      <div className="relative h-2 rounded-full bg-surface-2" role="img" aria-label={`Score ${score} on a scale from −100 (sell) to +100 (buy)`}>
        <div className="absolute inset-y-0 left-[30%] right-[30%] bg-ink-3/15" aria-hidden />
        <div className="absolute -inset-y-0.75 left-1/2 w-px bg-ink-3/50" aria-hidden />
        <div
          className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface-1"
          style={{ left: `${pct}%`, background: color }}
          aria-hidden
        />
      </div>
      <div className="tabular mt-1 flex justify-between text-[10px] text-ink-3">
        <span>Sell −100</span>
        <span>0</span>
        <span>+100 Buy</span>
      </div>
    </div>
  );
}

function RuleRow({ rule, colors }: { rule: SignalRule; colors: ReturnType<typeof useSignalColors> }) {
  const icon = !rule.available ? '–' : rule.vote > 0 ? '▲' : rule.vote < 0 ? '▼' : '■';
  const color = !rule.available ? colors.muted : rule.vote > 0 ? colors.up : rule.vote < 0 ? colors.down : colors.muted;
  const verdict = !rule.available ? 'skipped' : rule.vote > 0 ? 'bullish' : rule.vote < 0 ? 'bearish' : 'neutral';
  return (
    <li className={cn('flex gap-2 py-1.5', !rule.available && 'opacity-60')}>
      <span aria-hidden className="mt-0.5 w-3 shrink-0 text-center text-[10px]" style={{ color }}>{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-ink-1">
          {rule.name} <span className="sr-only">: {verdict}</span>
        </p>
        <p className="text-[11px] leading-snug text-ink-3">{rule.note}</p>
      </div>
    </li>
  );
}

function Details({ data, colors }: { data: SignalEvaluation; colors: ReturnType<typeof useSignalColors> }) {
  const groups = (['trend', 'momentum', 'confirmation'] as const).map((g) => ({ g, rules: data.rules.filter((r) => r.group === g) }));
  return (
    <div className="mt-3 max-h-80 space-y-2 overflow-y-auto border-t border-line pt-2">
      {groups.map(({ g, rules }) =>
        rules.length ? (
          <div key={g}>
            <p className="text-[10px] font-semibold tracking-wide text-ink-3 uppercase">
              {GROUP_NAME[g]} <span className="font-normal normal-case">· weight ×{rules[0]?.weight}</span>
            </p>
            <ul className="divide-y divide-line/60">
              {rules.map((r) => <RuleRow key={r.id} rule={r} colors={colors} />)}
            </ul>
          </div>
        ) : null,
      )}
      {data.levels && (
        <p className="border-t border-line pt-2 text-[11px] text-ink-3">
          Volatility (ATR 14): {formatPrice(data.levels.atr14)} ({data.levels.atrPercent}% a day). A stop 2×ATR below the close would sit near{' '}
          <span className="tabular text-ink-2">{formatPrice(data.levels.stopLoss)}</span>.
        </p>
      )}
    </div>
  );
}

export function SignalCard({ symbol, className }: { symbol: string; className?: string }) {
  const { data, isLoading, error, refetch } = useSignals(symbol);
  const [open, setOpen] = useState(false);
  const colors = useSignalColors();
  const detailsId = useId();

  const s = data?.data;
  const color = signalTone(s?.signal ?? null, colors);

  return (
    <Card className={cn('px-4 py-3.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-xs font-semibold text-ink-2">Technical signal</h2>
        {s?.asOf && <span className="text-[11px] text-ink-3">as of {formatTradeDate(s.asOf)}</span>}
      </div>

      {isLoading && (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-2 w-full" />
        </div>
      )}

      {error && !data && <ErrorState error={error} onRetry={() => void refetch()} compact />}

      {s && s.signal === null && (
        <div className="mt-2 text-sm text-ink-2">
          <p className="font-semibold text-ink-1">
            {s.warnings.some((w) => w.code === 'PRICE_ADJUSTMENT') ? 'Paused after a price adjustment' : 'Not enough history'}
          </p>
        </div>
      )}

      {s && s.signal !== null && s.score !== null && (
        <>
          <div className="mt-2 flex items-center justify-between gap-3">
            <span
              className="rounded-lg px-3 py-1.5 text-xl font-bold tracking-tight uppercase"
              style={{ color, background: `color-mix(in srgb, ${color} 14%, transparent)`, border: `1px solid color-mix(in srgb, ${color} 40%, transparent)` }}
            >
              {SIGNAL_LABEL[s.signal]}
            </span>
            <span className="tabular text-right">
              <span className="block text-2xl font-semibold text-ink-1">{s.score > 0 ? `+${s.score}` : s.score}</span>
              <span className="block text-[10px] text-ink-3">score</span>
            </span>
          </div>

          <div className="mt-3">
            <ScoreBar score={s.score} color={color} />
          </div>

          <p className="mt-2 flex flex-wrap gap-x-2 text-[11px] text-ink-2">
            <span><span style={{ color: colors.up }}>▲</span> {s.counts.bullish} bullish</span>
            <span><span style={{ color: colors.muted }}>■</span> {s.counts.neutral} neutral</span>
            <span><span style={{ color: colors.down }}>▼</span> {s.counts.bearish} bearish</span>
            {s.counts.unavailable > 0 && <span className="text-ink-3">· {s.counts.unavailable} skipped</span>}
          </p>
        </>
      )}

      {s && s.warnings.length > 0 && (
        <ul className="mt-2 space-y-1">
          {s.warnings.map((w) => (
            <li key={w.code} className="flex gap-1.5 text-[11px] leading-snug text-ink-2">
              <span aria-hidden className="text-warning">⚠</span>
              {w.message}
            </li>
          ))}
        </ul>
      )}

      {s && s.adjustments.length > 0 && (
        <p className="mt-2 flex gap-1.5 text-[11px] leading-snug text-ink-3">
          <span aria-hidden>ⓘ</span>
          <span>
            Past prices adjusted for {s.adjustments.map((a) => `${a.label} (${formatTradeDate(a.exDate)})`).join(', ')}, as NEPSE does, so the share-count change isn't read as a price drop.
          </span>
        </p>
      )}

      {s && s.rules.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={detailsId}
            className="mt-2 text-xs font-medium text-accent hover:underline"
          >
            {open ? 'Hide reasons' : 'Why?'}
          </button>
          <div id={detailsId} hidden={!open}>
            {open && <Details data={s} colors={colors} />}
          </div>
        </>
      )}

      {data && <p className="mt-2 border-t border-line pt-2 text-[10px] text-ink-3">{data.meta.disclaimer}</p>}
    </Card>
  );
}
