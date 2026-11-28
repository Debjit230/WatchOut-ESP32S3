import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ErrorInfo,
  type ReactNode,
} from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import { cn } from '@/lib/cn';
import { isPerfBadgeEnabled, PerfBadge, PerfProbe } from './PerfBadge';

export interface SceneCanvasProps {
  children: ReactNode;
  className?: string;
  camera?: ComponentProps<typeof Canvas>['camera'];
  interactive?: boolean;
  perfLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Handled gracefully by rendering CSS fallback
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Pure CSS radial-glow fallback shown when WebGL is unavailable, lost, or loading.
 */
function SceneCssFallback({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('h-full w-full bg-background', className)}
      style={{
        backgroundImage:
          'radial-gradient(circle at 28% 35%, rgba(79, 195, 242, 0.22), transparent 52%), radial-gradient(circle at 72% 65%, rgba(75, 73, 217, 0.26), transparent 55%)',
      }}
    />
  );
}

/**
 * Shared performance-aware wrapper around React Three Fiber's Canvas:
 * - Uses useSceneQuality for responsive DPR capping ([1, 1.5] mobile / [1, 2] desktop)
 * - Pauses rendering (frameloop="never") when tab is hidden or canvas scrolls off-screen
 * - Handles webglcontextlost gracefully by switching to the CSS glow fallback
 */
export function SceneCanvas({
  children,
  className,
  camera = { position: [0, 0, 6], fov: 55 },
  interactive = false,
  perfLabel,
}: SceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasElRef = useRef<HTMLCanvasElement | null>(null);
  const perfTextRef = useRef<HTMLSpanElement | null>(null);

  const { dpr } = useSceneQuality();
  const [showPerf] = useState<boolean>(() => isPerfBadgeEnabled());
  const [webGLSupported] = useState<boolean>(() => checkWebGLSupport());
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [isTabVisible, setIsTabVisible] = useState<boolean>(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );
  const [isInView, setIsInView] = useState<boolean>(true);

  useEffect(() => {
    const handleVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { rootMargin: '120px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleContextLost = useCallback((event: Event) => {
    event.preventDefault();
    console.warn('WebGL context lost; switching to CSS glow fallback.');
    setContextLost(true);
  }, []);

  const handleCreated = useCallback(
    ({ gl }: RootState) => {
      const domEl = gl.domElement;
      if (canvasElRef.current && canvasElRef.current !== domEl) {
        canvasElRef.current.removeEventListener('webglcontextlost', handleContextLost);
      }
      canvasElRef.current = domEl;
      domEl.addEventListener('webglcontextlost', handleContextLost);
    },
    [handleContextLost]
  );

  useEffect(() => {
    return () => {
      if (canvasElRef.current) {
        canvasElRef.current.removeEventListener('webglcontextlost', handleContextLost);
        canvasElRef.current = null;
      }
    };
  }, [handleContextLost]);

  const isActive = isTabVisible && isInView;
  const frameloop: 'always' | 'never' = isActive ? 'always' : 'never';
  const fallback = <SceneCssFallback />;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        'h-full w-full',
        interactive ? 'pointer-events-auto' : 'pointer-events-none',
        className
      )}
    >
      {!webGLSupported || contextLost ? (
        fallback
      ) : (
        <WebGLErrorBoundary fallback={fallback}>
          <Suspense fallback={fallback}>
            <Canvas
              dpr={dpr}
              frameloop={frameloop}
              camera={camera}
              onCreated={handleCreated}
              gl={{
                antialias: true,
                powerPreference: 'high-performance',
                alpha: true,
              }}
            >
              {children}
              {import.meta.env.DEV && showPerf && (
                <PerfProbe targetRef={perfTextRef} label={perfLabel} />
              )}
            </Canvas>
            {import.meta.env.DEV && showPerf && isActive && (
              <PerfBadge textRef={perfTextRef} label={perfLabel} />
            )}
          </Suspense>
        </WebGLErrorBoundary>
      )}
    </div>
  );
}
