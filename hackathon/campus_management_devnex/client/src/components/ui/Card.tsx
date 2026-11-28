import { forwardRef, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface CardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

/**
 * Glassmorphism container card with optional header (title, subtitle, action) and hover lift.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ title, subtitle, action, children, className, ...props }, ref) => {
    const hasHeader = Boolean(title || subtitle || action);

    return (
      <div
        ref={ref}
        className={cn(
          'glass rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow-indigo sm:p-6',
          className
        )}
        {...props}
      >
        {hasHeader && (
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              {title && <h2 className="truncate text-lg font-semibold text-text">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}
        {children}
      </div>
    );
  }
);

Card.displayName = 'Card';
