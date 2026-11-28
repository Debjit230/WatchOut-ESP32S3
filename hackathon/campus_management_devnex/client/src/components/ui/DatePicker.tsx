import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, todayStr } from '@/lib/dates';
import { Button } from './Button';

export interface DatePickerProps {
  value: string;
  onChange: (nextDate: string) => void;
  max?: string;
  label?: string;
}

/**
 * Brand-styled native date picker with previous/next day steppers and a Today shortcut.
 */
export function DatePicker({
  value,
  onChange,
  max = todayStr(),
  label = 'Session date',
}: DatePickerProps) {
  const prevDate = addDays(value, -1);
  const nextDate = addDays(value, 1);
  const canGoNext = nextDate <= max;
  const isToday = value === max;

  return (
    <div className="space-y-1.5">
      {label && <span className="block text-xs font-medium text-muted">{label}</span>}

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(prevDate)}
          aria-label="Previous day"
          className="rounded-xl border border-white/15 bg-panel-light/85 p-2.5 text-muted transition hover:border-primary/50 hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <input
          type="date"
          aria-label={label}
          value={value}
          max={max}
          onChange={(e) => {
            if (e.target.value) onChange(e.target.value);
          }}
          className="rounded-xl border border-white/15 bg-panel-light/85 px-3 py-2 text-sm text-text [color-scheme:dark] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
        />

        <button
          type="button"
          disabled={!canGoNext}
          onClick={() => onChange(nextDate)}
          aria-label="Next day"
          className="rounded-xl border border-white/15 bg-panel-light/85 p-2.5 text-muted transition hover:border-primary/50 hover:text-primary focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <Button
          variant="secondary"
          size="sm"
          disabled={isToday}
          onClick={() => onChange(max)}
        >
          Today
        </Button>
      </div>
    </div>
  );
}
