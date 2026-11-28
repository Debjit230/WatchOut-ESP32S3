import { Logo } from '@/components/brand/Logo';

/**
 * Full-screen branded Suspense fallback displayed while lazy-loaded route chunks load.
 */
export function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading page"
      className="flex min-h-screen flex-col items-center justify-center bg-background px-4 text-text"
    >
      <div className="relative flex items-center justify-center">
        {/* Pulsing cyan outer ring */}
        <span
          aria-hidden="true"
          className="absolute h-20 w-20 animate-ping rounded-full border border-primary/50"
        />
        {/* Soft static glow halo */}
        <span
          aria-hidden="true"
          className="absolute h-20 w-20 rounded-full border border-primary/40 shadow-glow-cyan"
        />
        <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-panel/90">
          <Logo showWordmark={false} size="lg" />
        </div>
      </div>

      <p className="mt-6 text-sm font-medium tracking-wider text-primary">Loading...</p>
    </div>
  );
}

export default RouteFallback;
