import { useState, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/cn';

export interface TiltCardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  maxTilt?: number;
}

/**
 * Glass card that applies a subtle CSS 3D tilt based on cursor position.
 * Respects prefers-reduced-motion.
 */
export function TiltCard({
  children,
  maxTilt = 8,
  className,
  style,
  ...props
}: TiltCardProps) {
  const reducedMotion = useReducedMotion();
  const [transform, setTransform] = useState<string>(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
  );

  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * maxTilt * 2;
    const rotateX = (0.5 - y) * maxTilt * 2;
    setTransform(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`
    );
  };

  const handleMouseLeave = () => {
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        ...style,
        transform: reducedMotion ? undefined : transform,
      }}
      className={cn(
        'glass rounded-2xl p-6 transition-transform duration-200 ease-out hover:border-primary/45 hover:shadow-glow-cyan',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
