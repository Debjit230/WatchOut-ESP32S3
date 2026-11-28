import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { createPortal } from 'react-dom';
import { useFrame, useThree } from '@react-three/fiber';

const PERF_CONTAINER_ID = 'sms-perf-badge-container';

/**
 * Checks whether the ?perf=1 query flag is enabled in development mode.
 */
export function isPerfBadgeEnabled(): boolean {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('perf') === '1';
}

function getOrCreatePerfContainer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let container = document.getElementById(PERF_CONTAINER_ID);
  if (!container) {
    container = document.createElement('div');
    container.id = PERF_CONTAINER_ID;
    container.className =
      'pointer-events-none fixed bottom-3 left-3 z-[70] flex flex-col gap-1.5';
    document.body.appendChild(container);
  }
  return container;
}

/**
 * R3F child probe that samples FPS and draw calls inside useFrame without triggering React state updates.
 * Writes directly to the badge text DOM node via ref every ~500ms.
 */
export function PerfProbe({
  targetRef,
  label,
}: {
  targetRef: MutableRefObject<HTMLSpanElement | null>;
  label?: string;
}) {
  const gl = useThree((state) => state.gl);
  const framesRef = useRef(0);
  const elapsedRef = useRef(0);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    framesRef.current += 1;
    elapsedRef.current += dt;

    if (elapsedRef.current >= 0.5) {
      const fps = Math.round(framesRef.current / elapsedRef.current);
      const calls = gl.info.render.calls;
      const prefix = label ? `${label}: ` : '';

      if (targetRef.current) {
        targetRef.current.textContent = `${prefix}${fps} FPS · ${calls} calls`;
      }

      framesRef.current = 0;
      elapsedRef.current = 0;
    }
  });

  return null;
}

export interface PerfBadgeProps {
  textRef: MutableRefObject<HTMLSpanElement | null>;
  label?: string;
}

/**
 * Dev-only corner overlay showing live FPS and WebGL draw calls when ?perf=1 is in the URL.
 * Portals to document.body so badges stay visible above fixed -z-10 background canvases.
 */
export function PerfBadge({ textRef, label }: PerfBadgeProps) {
  const [enabled] = useState<boolean>(() => isPerfBadgeEnabled());
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (!enabled) return;
    setPortalRoot(getOrCreatePerfContainer());
  }, [enabled]);

  useEffect(() => {
    if (enabled && textRef.current && !textRef.current.textContent) {
      const prefix = label ? `${label}: ` : '';
      textRef.current.textContent = `${prefix}-- FPS · -- calls`;
    }
  }, [enabled, label, portalRoot, textRef]);

  if (!enabled || !portalRoot) return null;

  return createPortal(
    <div
      aria-hidden="true"
      className="pointer-events-none rounded-lg border border-primary/40 bg-panel/90 px-2.5 py-1 font-mono text-[11px] font-medium text-primary shadow-glow-cyan backdrop-blur-md"
    >
      <span ref={textRef}>{label ? `${label}: ` : ''}-- FPS · -- calls</span>
    </div>,
    portalRoot
  );
}
