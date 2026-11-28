import { cn } from '@/lib/cn';

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'center' | 'left';
  className?: string;
}

/**
 * Consistent section title block with optional eyebrow pill, fluid gradient title, and subtitle.
 */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  className,
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        'space-y-3',
        align === 'center' ? 'mx-auto max-w-2xl text-center' : 'text-left',
        className
      )}
    >
      {eyebrow && (
        <span className="inline-block rounded-full border border-primary/35 bg-primary/10 px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
          {eyebrow}
        </span>
      )}
      <h2 className="gradient-text text-[clamp(1.65rem,3.6vw,2.5rem)] font-bold leading-tight tracking-tight">
        {title}
      </h2>
      {subtitle && <p className="text-base text-muted sm:text-lg">{subtitle}</p>}
    </div>
  );
}
