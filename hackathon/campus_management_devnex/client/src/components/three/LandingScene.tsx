import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Float, RoundedBox } from '@react-three/drei';
import type { MotionValue } from 'framer-motion';
import * as THREE from 'three';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import { SceneCanvas } from './SceneCanvas';

export interface LandingSceneProps {
  scrollProgress: MotionValue<number>;
}

const PANEL_CONFIGS = [
  { label: 'Attendance', color: '#4fc3f2' },
  { label: 'Marks', color: '#4b49d9' },
  { label: 'Notices', color: '#4fc3f2' },
  { label: 'Courses', color: '#4b49d9' },
  { label: 'Students', color: '#4fc3f2' },
  { label: 'Faculty', color: '#4b49d9' },
];

const BAR_HEIGHTS = [1.4, 2.3, 1.9, 2.9, 2.5, 3.2, 2.1, 2.7];
const BASE_PARTICLE_COUNT = 900;

/**
 * Central hero icosahedron (cyan wireframe + additive glow shell + inner solid indigo core).
 */
function HeroCrystal({ reducedMotion }: { reducedMotion: boolean }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);
  const glowRef = useRef<THREE.Mesh>(null);

  useFrame((_state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (outerRef.current) {
      outerRef.current.rotation.x += dt * 0.14;
      outerRef.current.rotation.y += dt * 0.22;
    }
    if (glowRef.current) {
      glowRef.current.rotation.x += dt * 0.14;
      glowRef.current.rotation.y += dt * 0.22;
    }
    if (innerRef.current) {
      innerRef.current.rotation.x -= dt * 0.2;
      innerRef.current.rotation.y -= dt * 0.28;
    }
  });

  return (
    <Float
      speed={reducedMotion ? 0 : 1.4}
      rotationIntensity={reducedMotion ? 0 : 0.2}
      floatIntensity={reducedMotion ? 0 : 0.45}
    >
      <group position={[0, 0.3, 0]}>
        <mesh ref={outerRef}>
          <icosahedronGeometry args={[1.65, 1]} />
          <meshBasicMaterial color="#4fc3f2" wireframe transparent opacity={0.85} />
        </mesh>

        {/* Additive-blended soft cyan glow halo */}
        <mesh ref={glowRef} scale={1.12}>
          <icosahedronGeometry args={[1.65, 1]} />
          <meshBasicMaterial
            color="#4fc3f2"
            transparent
            opacity={0.14}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Opposite-rotating solid indigo core */}
        <mesh ref={innerRef}>
          <icosahedronGeometry args={[0.92, 0]} />
          <meshStandardMaterial
            color="#4b49d9"
            emissive="#4b49d9"
            emissiveIntensity={0.55}
            roughness={0.35}
            metalness={0.45}
            flatShading
          />
        </mesh>
      </group>
    </Float>
  );
}

/**
 * Ring of 6 orbiting translucent campus data panels with emissive edges.
 */
function DataPanelRing({
  isMobile,
  reducedMotion,
}: {
  isMobile: boolean;
  reducedMotion: boolean;
}) {
  const ringRef = useRef<THREE.Group>(null);
  const edgeGeometry = useMemo(() => {
    const box = new THREE.BoxGeometry(1.15, 0.72, 0.06);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, []);

  useEffect(() => {
    return () => {
      edgeGeometry.dispose();
    };
  }, [edgeGeometry]);

  const radius = isMobile ? 3.2 : 4.2;

  useFrame((_state, delta) => {
    if (reducedMotion || !ringRef.current) return;
    const dt = Math.min(delta, 0.05);
    ringRef.current.rotation.y += dt * 0.12;
  });

  return (
    <group ref={ringRef} position={[0, 0.2, 0]}>
      {PANEL_CONFIGS.map((panel, index) => {
        const angle = (index / PANEL_CONFIGS.length) * Math.PI * 2;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius;
        const y = Math.sin(angle * 2) * 0.45;

        return (
          <Float
            key={panel.label}
            speed={reducedMotion ? 0 : 1.5}
            floatIntensity={reducedMotion ? 0 : 0.35}
            rotationIntensity={reducedMotion ? 0 : 0.15}
          >
            <group position={[x, y, z]} rotation={[0, -angle + Math.PI / 2, 0]}>
              <RoundedBox args={[1.15, 0.72, 0.06]} radius={0.04} smoothness={2}>
                <meshStandardMaterial
                  color="#0e0f2e"
                  emissive={panel.color}
                  emissiveIntensity={0.28}
                  transparent
                  opacity={0.72}
                  roughness={0.25}
                  metalness={0.5}
                />
              </RoundedBox>
              <lineSegments geometry={edgeGeometry}>
                <lineBasicMaterial color={panel.color} transparent opacity={0.85} />
              </lineSegments>
            </group>
          </Float>
        );
      })}
    </group>
  );
}

/**
 * 3D bar chart of 8 glowing bars that rise smoothly as scroll passes 0.35..0.6.
 */
function AnimatedBarChart({
  scrollProgress,
  reducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  reducedMotion: boolean;
}) {
  const barRefs = useRef<Array<THREE.Mesh | null>>([]);
  const haloRefs = useRef<Array<THREE.Mesh | null>>([]);
  const barGeometry = useMemo(() => new THREE.BoxGeometry(0.42, 1, 0.42), []);

  useEffect(() => {
    return () => {
      barGeometry.dispose();
    };
  }, [barGeometry]);

  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.05);
    const progress = scrollProgress.get();
    // Ease activation between scroll 0.25 and 0.6
    const factor = reducedMotion
      ? 1
      : THREE.MathUtils.clamp((progress - 0.22) / 0.3, 0.12, 1);

    for (let i = 0; i < BAR_HEIGHTS.length; i++) {
      const targetHeight = BAR_HEIGHTS[i] * factor;
      const bar = barRefs.current[i];
      const halo = haloRefs.current[i];

      if (bar) {
        bar.scale.y = reducedMotion
          ? targetHeight
          : THREE.MathUtils.lerp(bar.scale.y, targetHeight, Math.min(1, dt * 5));
        bar.position.y = bar.scale.y * 0.5;
      }

      if (halo && bar) {
        halo.scale.y = bar.scale.y * 1.05;
        halo.position.y = bar.position.y;
      }
    }
  });

  return (
    <group position={[0, -3.45, -7.2]}>
      {BAR_HEIGHTS.map((_, index) => {
        const x = (index - (BAR_HEIGHTS.length - 1) / 2) * 0.72;
        const isCyan = index % 2 === 0;
        const color = isCyan ? '#4fc3f2' : '#4b49d9';

        return (
          <group key={index} position={[x, 0, 0]}>
            <mesh
              ref={(el) => {
                barRefs.current[index] = el;
              }}
              geometry={barGeometry}
              scale={[1, 0.2, 1]}
              position={[0, 0.1, 0]}
            >
              <meshStandardMaterial
                color={color}
                emissive={color}
                emissiveIntensity={0.75}
                roughness={0.25}
                metalness={0.4}
              />
            </mesh>
            <mesh
              ref={(el) => {
                haloRefs.current[index] = el;
              }}
              geometry={barGeometry}
              scale={[1.22, 0.22, 1.22]}
              position={[0, 0.1, 0]}
            >
              <meshBasicMaterial
                color={color}
                transparent
                opacity={0.15}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Upward-drifting particle field using a BufferGeometry built once with Float32Array.
 */
function UpwardParticles({
  count,
  reducedMotion,
}: {
  count: number;
  reducedMotion: boolean;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3] = (Math.random() - 0.5) * 24;
      arr[i3 + 1] = Math.random() * 14 - 4;
      arr[i3 + 2] = (Math.random() - 0.5) * 24 - 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  useFrame((_state, delta) => {
    if (reducedMotion || !pointsRef.current) return;
    const dt = Math.min(delta, 0.05);
    const attr = pointsRef.current.geometry.getAttribute(
      'position'
    ) as THREE.BufferAttribute;
    const array = attr.array as Float32Array;

    for (let i = 0; i < count; i++) {
      const yIdx = i * 3 + 1;
      array[yIdx] += dt * 0.35;
      if (array[yIdx] > 10) {
        array[yIdx] = -4;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        transparent
        color="#4fc3f2"
        size={0.048}
        sizeAttenuation
        depthWrite={false}
        opacity={0.65}
      />
    </points>
  );
}

/**
 * Moves the camera smoothly along a CatmullRomCurve3 driven by scrollProgress + mouse parallax.
 */
function ScrollCameraRig({
  scrollProgress,
  mouseRef,
  reducedMotion,
}: {
  scrollProgress: MotionValue<number>;
  mouseRef: MutableRefObject<{ x: number; y: number }>;
  reducedMotion: boolean;
}) {
  const { cameraCurve, lookCurve } = useMemo(() => {
    const cam = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.9, 8.2), // Hero
      new THREE.Vector3(3.1, 1.3, 4.4), // Features / Roles
      new THREE.Vector3(0.4, -0.4, -1.6), // How it works / Bar chart (0.35-0.6)
      new THREE.Vector3(-2.8, 0.8, -5.2), // Stats / Impact
      new THREE.Vector3(0, 1.6, -10.5), // CTA / Footer
    ]);

    const look = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.2, 0),
      new THREE.Vector3(0, 0.0, -1.5),
      new THREE.Vector3(0, -1.7, -7.2),
      new THREE.Vector3(0, -1.0, -7.2),
      new THREE.Vector3(0, 0.2, -3.5),
    ]);

    return { cameraCurve: cam, lookCurve: look };
  }, []);

  const targetPos = useMemo(() => new THREE.Vector3(), []);
  const targetLook = useMemo(() => new THREE.Vector3(), []);
  const currentLook = useMemo(() => new THREE.Vector3(0, 0.2, 0), []);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = THREE.MathUtils.clamp(scrollProgress.get(), 0, 1);
    cameraCurve.getPointAt(t, targetPos);
    lookCurve.getPointAt(t, targetLook);

    if (!reducedMotion) {
      targetPos.x += mouseRef.current.x * 0.55;
      targetPos.y += mouseRef.current.y * 0.35;
    }

    const step = reducedMotion ? 1 : Math.min(1, dt * 4.5);
    state.camera.position.lerp(targetPos, step);
    currentLook.lerp(targetLook, step);
    state.camera.lookAt(currentLook);
  });

  return null;
}

/**
 * Full-screen fixed "Digital Campus" Three.js scene driven by page scroll.
 */
export function LandingScene({ scrollProgress }: LandingSceneProps) {
  const { isMobile, reducedMotion, particleCount } = useSceneQuality();
  const mouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const count = particleCount(BASE_PARTICLE_COUNT);

  useEffect(() => {
    if (reducedMotion) return;
    const handleMouseMove = (event: MouseEvent) => {
      mouseRef.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      mouseRef.current.y = -(event.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [reducedMotion]);

  return (
    <div className="fixed inset-0 -z-10 pointer-events-none" aria-hidden="true">
      <SceneCanvas camera={{ position: [0, 0.9, 8.2], fov: 55 }} perfLabel="Landing">
        <color attach="background" args={['#000000']} />
        <fog attach="fog" args={['#000000', 9, 28]} />

        <ambientLight intensity={0.45} />
        <pointLight position={[5, 6, 6]} intensity={1.8} color="#4fc3f2" />
        <pointLight position={[-6, -2, -5]} intensity={1.5} color="#4b49d9" />

        <HeroCrystal reducedMotion={reducedMotion} />
        <DataPanelRing isMobile={isMobile} reducedMotion={reducedMotion} />
        <AnimatedBarChart scrollProgress={scrollProgress} reducedMotion={reducedMotion} />
        <UpwardParticles count={count} reducedMotion={reducedMotion} />

        {/* Dim indigo grid floor fading into distance fog */}
        <gridHelper args={[44, 44, '#4b49d9', '#1b1d52']} position={[0, -3.5, -4]} />

        <ScrollCameraRig
          scrollProgress={scrollProgress}
          mouseRef={mouseRef}
          reducedMotion={reducedMotion}
        />
      </SceneCanvas>
    </div>
  );
}

export default LandingScene;
