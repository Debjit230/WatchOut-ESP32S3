import { cn } from '@/lib/cn';

export interface ProgressBarProps {
  value: number;
  label?: string;
  showValue?: boolean;
  className?: string;
}

/**
 * Progress indicator clamped to 0..100 with threshold-based colors:
 * - < 70: danger (red)
 * - 70..84: warning (amber)
 * - >= 85: success (green)
 */
export function ProgressBar({
  value,
  label,
  showValue = true,
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value));

  const barColorClass =
    clamped < 70 ? 'bg-danger' : clamped < 85 ? 'bg-warning' : 'bg-success';

  const textColorClass =
    clamped < 70 ? 'text-danger' : clamped < 85 ? 'text-warning' : 'text-success';

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-muted">{label ?? 'Progress'}</span>
          {showValue && <span className={textColorClass}>{clamped}%</span>}
        </div>
      )}

      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full bg-panel-light border border-white/10"
      >
        <div
          className={cn('h-full rounded-full transition-all duration-500 ease-out', barColorClass)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
