import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

/**
 * Animates a number from 0 up to `target` when `inView` becomes true.
 * Jumps straight to `target` when prefers-reduced-motion is enabled.
 */
export function useCountUp(target: number, inView: boolean, durationMs = 1200): number {
  const reducedMotion = useReducedMotion();
  const [value, setValue] = useState<number>(0);

  useEffect(() => {
    if (!inView) return;
    if (reducedMotion || durationMs <= 0) {
      setValue(target);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      // Ease-out cubic for smooth deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, inView, durationMs, reducedMotion]);

  return value;
}
