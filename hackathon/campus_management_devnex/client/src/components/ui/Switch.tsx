import { useId } from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Accessible toggle switch using role="switch".
 */
export function Switch({
  checked,
  onChange,
  label,
  disabled = false,
  className,
}: SwitchProps) {
  const id = useId();

  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50',
          checked
            ? 'border-primary/60 bg-primary/30'
            : 'border-white/15 bg-panel-light'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full transition-transform duration-200',
            checked ? 'translate-x-6 bg-primary' : 'translate-x-1 bg-muted'
          )}
        />
      </button>
      {label && (
        <label htmlFor={id} className="cursor-pointer text-xs font-medium text-muted">
          {label}
        </label>
      )}
    </div>
  );
}
