import { cn } from '@/lib/cn';

export interface SkeletonProps {
  className?: string;
}

/**
 * Shimmering loading placeholder matching the dark glass palette.
 */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'skeleton-shimmer rounded-xl border border-white/5',
        className
      )}
    />
  );
}
