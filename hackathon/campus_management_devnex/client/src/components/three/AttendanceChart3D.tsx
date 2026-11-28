import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import { SceneCanvas } from './SceneCanvas';

export interface AttendanceChartBarItem {
  label: string;
  percentage: number;
}

export interface AttendanceChart3DProps {
  data: AttendanceChartBarItem[];
}

const MAX_BAR_HEIGHT = 2.6;
const THRESHOLD_Y = MAX_BAR_HEIGHT * 0.75;

function getBarColor(percentage: number): string {
  if (percentage < 70) return '#f87171';
  if (percentage < 85) return '#fbbf24';
  return '#34d399';
}

function ChartSceneContent({
  data,
  isMobile,
  reducedMotion,
}: {
  data: AttendanceChartBarItem[];
  isMobile: boolean;
  reducedMotion: boolean;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isInteracting, setIsInteracting] = useState(false);

  const barRefs = useRef<Array<THREE.Mesh | null>>([]);
  const haloRefs = useRef<Array<THREE.Mesh | null>>([]);
  const elapsedRef = useRef(0);

  const barGeometry = useMemo(() => new THREE.BoxGeometry(0.65, 1, 0.65), []);

  useEffect(() => {
    return () => {
      barGeometry.dispose();
    };
  }, [barGeometry]);

  const spacing = isMobile ? 1.25 : 1.55;
  const plateWidth = Math.max(4, data.length * spacing + 1.2);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;

    for (let i = 0; i < data.length; i++) {
      const targetHeight = Math.max(0.08, (data[i].percentage / 100) * MAX_BAR_HEIGHT);
      const bar = barRefs.current[i];
      const halo = haloRefs.current[i];

      // Staggered entrance delay per bar
      const canRise = reducedMotion || elapsedRef.current >= i * 0.1;
      const goal = canRise ? targetHeight : 0.05;

      if (bar) {
        bar.scale.y = reducedMotion
          ? goal
          : THREE.MathUtils.lerp(bar.scale.y, goal, Math.min(1, dt * 5.5));
        bar.position.y = bar.scale.y * 0.5;
      }

      if (halo && bar) {
        halo.scale.y = bar.scale.y * 1.04;
        halo.position.y = bar.position.y;
      }
    }
  });

  return (
    <>
      <color attach="background" args={['#07081a']} />
      <ambientLight intensity={0.55} />
      <pointLight position={[4, 6, 5]} intensity={1.7} color="#4fc3f2" />
      <pointLight position={[-4, 3, -4]} intensity={1.2} color="#4b49d9" />

      <group position={[0, -1.1, 0]}>
        {/* Dark reflective-style base plate */}
        <mesh position={[0, -0.08, 0]} receiveShadow>
          <boxGeometry args={[plateWidth, 0.14, 2.8]} />
          <meshStandardMaterial
            color="#0b0d24"
            metalness={0.75}
            roughness={0.22}
          />
        </mesh>

        {/* Glowing 75% target threshold plane */}
        <mesh position={[0, THRESHOLD_Y, 0]}>
          <boxGeometry args={[plateWidth - 0.3, 0.02, 1.8]} />
          <meshBasicMaterial color="#4fc3f2" transparent opacity={0.28} />
        </mesh>

        {/* 3D course bars */}
        {data.map((item, index) => {
          const x = (index - (data.length - 1) / 2) * spacing;
          const color = getBarColor(item.percentage);
          const isHovered = hoveredIndex === index;
          const targetHeight = Math.max(0.08, (item.percentage / 100) * MAX_BAR_HEIGHT);

          return (
            <group key={item.label} position={[x, 0, 0]}>
              <mesh
                ref={(el) => {
                  barRefs.current[index] = el;
                }}
                geometry={barGeometry}
                scale={[1, 0.05, 1]}
                position={[0, 0.025, 0]}
                onPointerOver={(event) => {
                  event.stopPropagation();
                  setHoveredIndex(index);
                }}
                onPointerOut={() => {
                  setHoveredIndex((prev) => (prev === index ? null : prev));
                }}
              >
                <meshStandardMaterial
                  color={color}
                  emissive={color}
                  emissiveIntensity={isHovered ? 1.15 : 0.55}
                  roughness={0.25}
                  metalness={0.35}
                />
              </mesh>

              {!isMobile && (
                <mesh
                  ref={(el) => {
                    haloRefs.current[index] = el;
                  }}
                  geometry={barGeometry}
                  scale={[1.18, 0.06, 1.18]}
                  position={[0, 0.03, 0]}
                >
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={isHovered ? 0.24 : 0.12}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
              )}

              {/* Hover tooltip */}
              {isHovered && (
                <Html position={[0, targetHeight + 0.45, 0]} center>
                  <div className="pointer-events-none whitespace-nowrap rounded-lg border border-primary/50 bg-panel/95 px-2.5 py-1 text-xs font-semibold text-text shadow-lg">
                    {item.label}: <span style={{ color }}>{item.percentage}%</span>
                  </div>
                </Html>
              )}

              {/* Course label under bar */}
              <Html position={[0, -0.35, 0.7]} center>
                <span className="pointer-events-none whitespace-nowrap text-[11px] font-medium text-muted">
                  {item.label}
                </span>
              </Html>
            </group>
          );
        })}
      </group>

      <OrbitControls
        enablePan={false}
        enableZoom={false}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 2.2}
        autoRotate={!reducedMotion && !isInteracting}
        autoRotateSpeed={0.8}
        onStart={() => setIsInteracting(true)}
        onEnd={() => setIsInteracting(false)}
      />
    </>
  );
}

/**
 * Interactive 3D Bar Chart of per-course attendance with a 75% threshold guide.
 */
export function AttendanceChart3D({ data }: AttendanceChart3DProps) {
  const { isMobile, reducedMotion } = useSceneQuality();

  return (
    <div className="h-[260px] min-h-[260px] w-full overflow-hidden rounded-xl border border-white/10 md:h-[320px] md:min-h-[320px]">
      <SceneCanvas
        interactive
        camera={{ position: [0, 2.2, 6.2], fov: 46 }}
        perfLabel="Chart3D"
      >
        <ChartSceneContent
          data={data}
          isMobile={isMobile}
          reducedMotion={reducedMotion}
        />
      </SceneCanvas>
    </div>
  );
}

export default AttendanceChart3D;
