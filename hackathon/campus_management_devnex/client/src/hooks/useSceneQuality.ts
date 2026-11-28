import { useCallback, useMemo } from 'react';
import { useIsMobile } from './useIsMobile';
import { useReducedMotion } from './useReducedMotion';

export interface SceneQuality {
  isMobile: boolean;
  reducedMotion: boolean;
  dpr: [number, number];
  particleCount: (base: number) => number;
}

/**
 * Shared quality settings consumed by every 3D scene and Canvas wrapper.
 * - Caps DPR at [1, 1.5] on mobile and [1, 2] on desktop.
 * - Halves particle counts on mobile (minimum 150) to keep frame times smooth.
 */
export function useSceneQuality(): SceneQuality {
  const isMobile = useIsMobile();
  const reducedMotion = useReducedMotion();

  const dpr = useMemo<[number, number]>(
    () => (isMobile ? [1, 1.5] : [1, 2]),
    [isMobile]
  );

  const particleCount = useCallback(
    (base: number) => {
      if (!isMobile) return base;
      return Math.max(150, Math.floor(base / 2));
    },
    [isMobile]
  );

  return useMemo(
    () => ({
      isMobile,
      reducedMotion,
      dpr,
      particleCount,
    }),
    [isMobile, reducedMotion, dpr, particleCount]
  );
}
