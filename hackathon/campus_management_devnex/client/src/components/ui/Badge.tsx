import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  children: ReactNode;
}

// High-contrast foreground colors against dark tinted glass panels
const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-panel-light text-slate-200 border-white/15',
  success: 'bg-success/15 text-emerald-300 border-success/40',
  warning: 'bg-warning/15 text-amber-200 border-warning/40',
  danger: 'bg-danger/15 text-red-300 border-danger/45',
  info: 'bg-primary/15 text-sky-300 border-primary/40',
};

/**
 * Compact status/category pill badge with WCAG-AA contrast on dark glass.
 */
export function Badge({ variant = 'default', children, className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium tracking-wide',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
