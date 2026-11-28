import { useRef, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import type { AttendanceStatus } from '@/types';

export interface StatusToggleProps {
  value: AttendanceStatus | null;
  onChange: (status: AttendanceStatus) => void;
  disabled?: boolean;
  studentName?: string;
}

const OPTIONS: Array<{
  value: AttendanceStatus;
  label: string;
  short: string;
  activeClass: string;
}> = [
  {
    value: 'PRESENT',
    label: 'Present',
    short: 'P',
    activeClass: 'border-success bg-success/20 text-success shadow-[0_0_12px_rgba(52,211,153,0.28)]',
  },
  {
    value: 'LATE',
    label: 'Late',
    short: 'L',
    activeClass: 'border-warning bg-warning/20 text-warning shadow-[0_0_12px_rgba(251,191,36,0.28)]',
  },
  {
    value: 'ABSENT',
    label: 'Absent',
    short: 'A',
    activeClass: 'border-danger bg-danger/20 text-danger shadow-[0_0_12px_rgba(248,113,113,0.28)]',
  },
];

/**
 * Compact 3-button segmented attendance control (Present / Late / Absent)
 * with arrow-key navigation inside role="radiogroup".
 */
export function StatusToggle({
  value,
  onChange,
  disabled = false,
  studentName,
}: StatusToggleProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (disabled) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (index + 1) % OPTIONS.length;
      onChange(OPTIONS[next].value);
      buttonRefs.current[next]?.focus();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (index - 1 + OPTIONS.length) % OPTIONS.length;
      onChange(OPTIONS[prev].value);
      buttonRefs.current[prev]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={studentName ? `Attendance status for ${studentName}` : 'Attendance status'}
      className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-background/70 p-1"
    >
      {OPTIONS.map((opt, idx) => {
        const isChecked = value === opt.value;
        const tabIdx = value === null ? (idx === 0 ? 0 : -1) : isChecked ? 0 : -1;

        return (
          <button
            key={opt.value}
            ref={(el) => {
              buttonRefs.current[idx] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isChecked}
            tabIndex={tabIdx}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'rounded-lg border px-2.5 py-1 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-primary/50 disabled:cursor-not-allowed disabled:opacity-50',
              isChecked
                ? opt.activeClass
                : 'border-transparent text-muted hover:bg-white/5 hover:text-text'
            )}
          >
            <span className="hidden sm:inline">{opt.label}</span>
            <span className="sm:hidden">{opt.short}</span>
          </button>
        );
      })}
    </div>
  );
}
