import { cn } from '@/lib/cn';
import { getInitials } from '@/lib/utils';

export interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const PALETTE = [
  'bg-cyan-500/20 text-primary border-primary/40',
  'bg-indigo-500/25 text-indigo-300 border-accent/50',
  'bg-emerald-500/20 text-success border-success/40',
  'bg-sky-500/20 text-sky-300 border-sky-400/40',
  'bg-violet-500/20 text-violet-300 border-violet-400/40',
];

const SIZE_CLASSES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Initials avatar with deterministic brand-aligned hue derived from the name.
 */
export function Avatar({ name, size = 'md', className }: AvatarProps) {
  const colorClass = PALETTE[hashName(name) % PALETTE.length];

  return (
    <div
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl border font-bold select-none',
        SIZE_CLASSES[size],
        colorClass,
        className
      )}
    >
      {getInitials(name)}
    </div>
  );
}
