import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  hint?: ReactNode;
}

interface Props<T extends string> {
  label: string;
  tabs: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function Tabs<T extends string>({ label, tabs, value, onChange, children, actions, className }: Props<T>) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.max(0, tabs.findIndex((t) => t.value === value));

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const next =
      e.key === 'ArrowRight' ? (current === last ? 0 : current + 1)
      : e.key === 'ArrowLeft' ? (current === 0 ? last : current - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next]!.value);
    refs.current[next]?.focus();
  };

  return (
    <div className={className}>
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-line">
        <div role="tablist" aria-label={label} className="-mb-px flex gap-1 overflow-x-auto" onKeyDown={onKeyDown}>
          {tabs.map((t, i) => {
            const selected = i === current;
            return (
              <button
                key={t.value}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${id}-tab-${t.value}`}
                aria-selected={selected}
                aria-controls={`${id}-panel`}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange(t.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-accent',
                  selected ? 'border-accent text-ink-1' : 'border-transparent text-ink-2 hover:border-line hover:text-ink-1',
                )}
              >
                {t.label}
                {t.hint !== undefined && <span className="tabular rounded-full bg-surface-2 px-1.5 text-[11px] font-normal text-ink-3">{t.hint}</span>}
              </button>
            );
          })}
        </div>
        {actions && <div className="pb-1.5">{actions}</div>}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tabs[current]?.value}`} className="pt-4">
        {children}
      </div>
    </div>
  );
}
