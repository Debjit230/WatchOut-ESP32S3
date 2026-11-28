import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-primary to-accent text-text border border-primary/40 hover:shadow-glow-cyan hover:brightness-110',
  secondary:
    'bg-panel-light text-text border border-white/15 hover:border-primary/50 hover:shadow-glow-indigo',
  ghost:
    'bg-transparent text-muted border border-transparent hover:bg-white/5 hover:text-text hover:border-white/10',
  danger:
    'bg-danger/15 text-red-200 border border-danger/45 hover:bg-danger/25 hover:border-danger hover:shadow-[0_0_20px_rgba(248,113,113,0.35)]',
};

// Maintain >= 44px touch targets on small screens (min-h-11) while keeping compact desktop sizing
const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-11 px-3 py-2 text-xs rounded-lg sm:min-h-0 sm:h-8 sm:py-0',
  md: 'min-h-11 px-4 py-2.5 text-sm rounded-xl sm:min-h-0 sm:h-10 sm:py-0',
  lg: 'min-h-12 px-6 text-base rounded-xl',
};

/**
 * Reusable brand button supporting variants, sizes, loading state, and left icons.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      variant = 'primary',
      size = 'md',
      loading = false,
      leftIcon,
      disabled,
      className,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const isDisabled = disabled || loading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <Spinner size="sm" className="text-current" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
      </button>
    );
  }
);

Button.displayName = 'Button';
