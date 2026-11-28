import { useRef, type ReactNode } from 'react';
import { useInView } from 'framer-motion';
import { useCountUp } from '@/hooks/useCountUp';
import { cn } from '@/lib/cn';
import { Card } from './Card';

export type StatAccent = 'cyan' | 'indigo' | 'success' | 'warning' | 'danger';

export interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
  trend?: string;
  accent?: StatAccent;
  className?: string;
}

const accentStyles: Record<StatAccent, { iconBox: string; valueText: string }> = {
  cyan: {
    iconBox: 'border-primary/35 bg-primary/10 text-primary',
    valueText: 'text-primary',
  },
  indigo: {
    iconBox: 'border-accent/45 bg-accent/15 text-primary',
    valueText: 'text-text',
  },
  success: {
    iconBox: 'border-success/35 bg-success/10 text-success',
    valueText: 'text-success',
  },
  warning: {
    iconBox: 'border-warning/35 bg-warning/10 text-warning',
    valueText: 'text-warning',
  },
  danger: {
    iconBox: 'border-danger/35 bg-danger/10 text-danger',
    valueText: 'text-danger',
  },
};

/**
 * KPI stat card with animated count-up value, icon, optional trend note, and accent color.
 */
export function StatCard({
  icon,
  label,
  value,
  suffix = '',
  decimals = 0,
  trend,
  accent = 'cyan',
  className,
}: StatCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });

  // Scale by 10^decimals during count-up so decimal values animate smoothly too
  const factor = Math.pow(10, decimals);
  const animatedScaled = useCountUp(Math.round(value * factor), inView, 900);
  const displayValue =
    decimals > 0 ? (animatedScaled / factor).toFixed(decimals) : String(animatedScaled);

  const style = accentStyles[accent];

  return (
    <div ref={ref}>
      <Card className={cn('p-5', className)}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              {label}
            </p>
            <p className={cn('mt-2 text-2xl font-bold sm:text-3xl', style.valueText)}>
              {displayValue}
              {suffix}
            </p>
          </div>
          <div
            className={cn(
              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
              style.iconBox
            )}
          >
            {icon}
          </div>
        </div>
        {trend && <p className="mt-3 text-xs text-muted">{trend}</p>}
      </Card>
    </div>
  );
}
