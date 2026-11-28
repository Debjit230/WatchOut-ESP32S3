import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import { cn } from '@/lib/cn';
import { SceneCanvas } from './SceneCanvas';

const BASE_PARTICLE_COUNT = 800;

/**
 * Outer cyan wireframe icosahedron and smaller inner indigo icosahedron
 * rotating in opposite directions (static pose under reduced motion).
 */
function RotatingIcosahedron({ reducedMotion }: { reducedMotion: boolean }) {
  const outerRef = useRef<THREE.Mesh>(null);
  const innerRef = useRef<THREE.Mesh>(null);

  useFrame((_state, delta) => {
    if (reducedMotion) return;
    const dt = Math.min(delta, 0.05);
    if (outerRef.current) {
      outerRef.current.rotation.x += dt * 0.14;
      outerRef.current.rotation.y += dt * 0.22;
    }
    if (innerRef.current) {
      innerRef.current.rotation.x -= dt * 0.18;
      innerRef.current.rotation.y -= dt * 0.26;
    }
  });

  return (
    <group>
      <mesh ref={outerRef}>
        <icosahedronGeometry args={[1.9, 1]} />
        <meshBasicMaterial color="#4fc3f2" wireframe transparent opacity={0.75} />
      </mesh>
      <mesh ref={innerRef}>
        <icosahedronGeometry args={[1.15, 0]} />
        <meshBasicMaterial color="#4b49d9" wireframe transparent opacity={0.65} />
      </mesh>
    </group>
  );
}

/**
 * Floating cyan particle field built once with BufferGeometry + Float32Array.
 */
function FloatingParticles({
  count,
  reducedMotion,
}: {
  count: number;
  reducedMotion: boolean;
}) {
  const pointsRef = useRef<THREE.Points>(null);

  const geometry = useMemo(() => {
    const coords = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      coords[i3] = (Math.random() - 0.5) * 20;
      coords[i3 + 1] = (Math.random() - 0.5) * 14;
      coords[i3 + 2] = (Math.random() - 0.5) * 14;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(coords, 3));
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
    pointsRef.current.rotation.y += dt * 0.025;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        transparent
        color="#4fc3f2"
        size={0.045}
        sizeAttenuation
        depthWrite={false}
        opacity={0.75}
      />
    </points>
  );
}

/**
 * Smoothly moves the camera toward the normalized mouse pointer position.
 * Holds a static centered pose under reduced motion.
 */
function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const origin = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const targetPos = useMemo(() => new THREE.Vector3(0, 0, 6), []);

  useFrame((state, delta) => {
    if (reducedMotion) {
      state.camera.position.set(0, 0, 6);
      state.camera.lookAt(origin);
      return;
    }

    const dt = Math.min(delta, 0.05);
    const lerpFactor = Math.min(1, dt * 2.4);
    targetPos.set(state.pointer.x * 0.7, state.pointer.y * 0.45, 6);
    state.camera.position.lerp(targetPos, lerpFactor);
    state.camera.lookAt(origin);
  });

  return null;
}

export interface HeroSceneProps {
  className?: string;
}

/**
 * Full-screen fixed 3D Canvas positioned behind page content.
 * Wrapped in SceneCanvas so WebGL pauses when hidden/offscreen and falls back cleanly.
 */
export function HeroScene({ className }: HeroSceneProps) {
  const { reducedMotion, particleCount } = useSceneQuality();
  const count = particleCount(BASE_PARTICLE_COUNT);

  return (
    <div
      className={cn('fixed inset-0 -z-10 pointer-events-none', className)}
      aria-hidden="true"
    >
      <SceneCanvas camera={{ position: [0, 0, 6], fov: 60 }} perfLabel="Hero">
        <color attach="background" args={['#000000']} />
        <RotatingIcosahedron reducedMotion={reducedMotion} />
        <FloatingParticles count={count} reducedMotion={reducedMotion} />
        <CameraRig reducedMotion={reducedMotion} />
      </SceneCanvas>
    </div>
  );
}

export default HeroScene;
