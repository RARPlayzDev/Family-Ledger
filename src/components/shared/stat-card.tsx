import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Money } from '@/components/shared/money';
import { cn } from '@/lib/utils';
import { formatPercent, type PercentChange } from '@/domain/money';

export type StatTone = 'neutral' | 'positive' | 'warn' | 'danger';

const TONE_TEXT: Record<StatTone, string> = {
  neutral: 'text-content',
  positive: 'text-accent',
  warn: 'text-warn',
  danger: 'text-danger',
};

const SPARK_PATHS = {
  positive: 'M2 22 L14 18 L24 20 L38 12 L52 15 L66 7 L80 10 L98 3',
  warn: 'M2 12 L16 15 L30 9 L46 18 L62 14 L78 21 L98 16',
  danger: 'M2 6 L18 11 L32 8 L48 16 L64 14 L80 20 L98 22',
  neutral: 'M2 18 L18 14 L34 16 L50 11 L66 13 L82 9 L98 11',
} as const;

const SPARK_COLORS: Record<StatTone, string> = {
  neutral: '#8B5CF6',
  positive: '#38BDF8',
  warn: '#FBBF24',
  danger: '#F87171',
};

/**
 * KPI tile.
 * `delta` uses the PercentChange domain type so an undefined comparison (no spend
 * last month) is rendered as wording rather than a fake 0% or a crash.
 */
export function StatCard({
  label,
  paise,
  hint,
  tone = 'neutral',
  delta,
  icon,
  sparkTone,
  className,
}: {
  label: string;
  paise: number;
  hint?: string;
  tone?: StatTone;
  delta?: { change: PercentChange; goodDirection?: 'up' | 'down' };
  icon?: ReactNode;
  sparkTone?: StatTone;
  className?: string;
}) {
  const change = delta?.change;
  const goodDirection = delta?.goodDirection ?? 'down';

  let deltaTone: StatTone = 'neutral';
  let DeltaIcon = Minus;
  if (change?.defined && change.direction !== 'flat') {
    DeltaIcon = change.direction === 'up' ? ArrowUpRight : ArrowDownRight;
    const isGood = change.direction === goodDirection;
    deltaTone = isGood ? 'positive' : 'warn';
  }

  const resolvedSparkTone = sparkTone ?? (change ? deltaTone : tone);
  const sparkColor = SPARK_COLORS[resolvedSparkTone];

  return (
    <Card className={cn('glass-card p-4 animate-fade-in-up', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="label-caps">{label}</p>
        {icon ? <span className="text-content-subtle [&_svg]:size-4">{icon}</span> : null}
      </div>
      {/* Two KPI tiles per row on a phone halves the dashboard scroll; the figures
          step down a size there so a long amount never wraps or overflows. */}
      <p className={cn('mt-2 text-lg font-semibold tracking-tight sm:text-2xl', TONE_TEXT[tone])}>
        <Money paise={paise} />
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {change ? (
          <span className={cn('inline-flex items-center gap-1 font-medium', TONE_TEXT[deltaTone])}>
            <DeltaIcon className="size-3.5" />
            {change.defined ? formatPercent(Math.abs(change.percent ?? 0)) : 'new'}
          </span>
        ) : null}
        {hint ? <span className="text-content-muted">{hint}</span> : null}
      </div>
      <svg
        viewBox="0 0 100 26"
        className="mt-3 h-6 w-full overflow-visible opacity-85"
        aria-hidden="true"
      >
        <path
          d={SPARK_PATHS[resolvedSparkTone]}
          fill="none"
          stroke={sparkColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Card>
  );
}
