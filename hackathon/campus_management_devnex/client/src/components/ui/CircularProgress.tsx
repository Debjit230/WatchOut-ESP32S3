import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/cn';

export interface CircularProgressProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
}

/**
 * Animated SVG circular ring displaying percentage in the center.
 * Color thresholds: <70 danger (red), 70..84 warning (amber), >=85 success (green).
 */
export function CircularProgress({
  value,
  size = 128,
  strokeWidth = 10,
  label,
  className,
}: CircularProgressProps) {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped < 70 ? '#f87171' : clamped < 85 ? '#fbbf24' : '#34d399';
  const textColor =
    clamped < 70 ? 'text-danger' : clamped < 85 ? 'text-warning' : 'text-success';

  return (
    <div className={cn('inline-flex flex-col items-center gap-2', className)}>
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? `Progress ${clamped}%`}
      >
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="rgba(255, 255, 255, 0.08)"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: reducedMotion ? 'none' : 'stroke-dashoffset 700ms ease-out',
              filter: `drop-shadow(0 0 6px ${strokeColor}66)`,
            }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={cn('font-bold', size >= 140 ? 'text-2xl' : 'text-lg', textColor)}>
            {clamped}%
          </span>
        </div>
      </div>
      {label && <span className="text-xs font-medium text-muted">{label}</span>}
    </div>
  );
}
