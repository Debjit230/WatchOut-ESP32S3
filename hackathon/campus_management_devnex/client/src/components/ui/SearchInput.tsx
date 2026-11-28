import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';

export interface SearchInputProps {
  value?: string;
  onDebouncedChange: (value: string) => void;
  placeholder?: string;
  delayMs?: number;
  ariaLabel?: string;
  className?: string;
}

/**
 * Search input with left magnifying glass, clear button, and built-in debounce.
 */
export function SearchInput({
  value,
  onDebouncedChange,
  placeholder = 'Search...',
  delayMs = 250,
  ariaLabel = 'Search',
  className,
}: SearchInputProps) {
  const [innerValue, setInnerValue] = useState(value ?? '');
  const debounced = useDebounce(innerValue, delayMs);

  useEffect(() => {
    if (value !== undefined && value !== innerValue) {
      setInnerValue(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    onDebouncedChange(debounced);
  }, [debounced, onDebouncedChange]);

  return (
    <div className={cn('relative w-full', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="text"
        aria-label={ariaLabel}
        value={innerValue}
        onChange={(e) => setInnerValue(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-white/15 bg-panel-light/70 py-2.5 pl-10 pr-9 text-sm text-text placeholder:text-muted/70 transition-all duration-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
      />
      {innerValue && (
        <button
          type="button"
          onClick={() => {
            setInnerValue('');
            onDebouncedChange('');
          }}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:bg-white/10 hover:text-text"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
