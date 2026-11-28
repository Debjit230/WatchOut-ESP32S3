import { cn } from '@/lib/cn';

export interface LogoProps {
  showWordmark?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const iconSizes = {
  sm: 'h-8 w-8',
  md: 'h-9 w-9',
  lg: 'h-11 w-11',
};

/**
 * Brand geometric "D"-style inline SVG mark (cyan top, indigo bottom, diagonal slash)
 * with optional "SMS" + "Rosogolla Runtime" wordmark.
 */
export function Logo({ showWordmark = true, size = 'md', className }: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-3 select-none', className)}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('shrink-0 drop-shadow-[0_0_12px_rgba(79,195,242,0.35)]', iconSizes[size])}
        aria-hidden="true"
      >
        <rect width="48" height="48" rx="12" fill="#0e0f2e" />
        <rect
          x="0.75"
          y="0.75"
          width="46.5"
          height="46.5"
          rx="11.25"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1.5"
        />

        {/* Top half of "D" mark in primary cyan */}
        <path
          d="M14 11H24C30.6274 11 36 16.3726 36 23V24H28.5V23C28.5 19.9624 26.0376 17.5 23 17.5H20.5V24H14V11Z"
          fill="#4fc3f2"
        />

        {/* Bottom half of "D" mark in accent indigo */}
        <path
          d="M14 24H20.5V30.5H23C26.0376 30.5 28.5 28.0376 28.5 25V24H36V25C36 31.6274 30.6274 37 24 37H14V24Z"
          fill="#4b49d9"
        />

        {/* Diagonal cyber slash */}
        <path
          d="M11 34L37 14"
          stroke="#000000"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M11 34L37 14"
          stroke="#4fc3f2"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      {showWordmark && (
        <div className="min-w-0 leading-tight">
          <p className="text-base font-extrabold tracking-wide text-text">SMS</p>
          <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-primary">
            Rosogolla Runtime
          </p>
        </div>
      )}
    </div>
  );
}
