import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { useSceneQuality } from '@/hooks/useSceneQuality';
import type { Role } from '@/types';
import { SceneCanvas } from './SceneCanvas';

export interface LoginSceneProps {
  role: Role | null;
}

const BASE_PARTICLE_COUNT = 480;

const ROLE_COLORS: Record<'IDLE' | Role, THREE.Color> = {
  IDLE: new THREE.Color('#4fc3f2'),
  STUDENT: new THREE.Color('#4fc3f2'),
  FACULTY: new THREE.Color('#4b49d9'),
  ADMIN: new THREE.Color('#7c8ff8'),
};

function updateRoleGroup(
  group: THREE.Group | null,
  active: boolean,
  scaleSpeed: number,
  dt: number,
  elapsedTime: number,
  reducedMotion: boolean
) {
  if (!group) return;
  const targetScale = active ? 1 : 0;
  const next = reducedMotion
    ? targetScale
    : THREE.MathUtils.lerp(group.scale.x, targetScale, scaleSpeed);
  group.scale.setScalar(next);
  group.visible = next > 0.01;

  if (!reducedMotion && active) {
    group.rotation.y += dt * 0.32;
    group.rotation.x = Math.sin(elapsedTime * 0.6) * 0.14;
  }
}

function LoginSceneContent({ role }: LoginSceneProps) {
  const { reducedMotion, particleCount } = useSceneQuality();
  const count = particleCount(BASE_PARTICLE_COUNT);

  const idleRef = useRef<THREE.Group>(null);
  const studentRef = useRef<THREE.Group>(null);
  const facultyRef = useRef<THREE.Group>(null);
  const adminRef = useRef<THREE.Group>(null);
  const adminRing1Ref = useRef<THREE.Mesh>(null);
  const adminRing2Ref = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const accentLightRef = useRef<THREE.PointLight>(null);

  const lookOrigin = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const cameraTarget = useMemo(() => new THREE.Vector3(0, 0, 5.4), []);

  const particleGeometry = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3] = (Math.random() - 0.5) * 12;
      arr[i3 + 1] = (Math.random() - 0.5) * 9;
      arr[i3 + 2] = (Math.random() - 0.5) * 8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, [count]);

  useEffect(() => {
    return () => {
      particleGeometry.dispose();
    };
  }, [particleGeometry]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const scaleSpeed = reducedMotion ? 1 : Math.min(1, dt * 7);
    const elapsed = state.clock.elapsedTime;

    updateRoleGroup(idleRef.current, role === null, scaleSpeed, dt, elapsed, reducedMotion);
    updateRoleGroup(
      studentRef.current,
      role === 'STUDENT',
      scaleSpeed,
      dt,
      elapsed,
      reducedMotion
    );
    updateRoleGroup(
      facultyRef.current,
      role === 'FACULTY',
      scaleSpeed,
      dt,
      elapsed,
      reducedMotion
    );
    updateRoleGroup(adminRef.current, role === 'ADMIN', scaleSpeed, dt, elapsed, reducedMotion);

    if (!reducedMotion && role === 'ADMIN') {
      if (adminRing1Ref.current) adminRing1Ref.current.rotation.z += dt * 0.7;
      if (adminRing2Ref.current) adminRing2Ref.current.rotation.x -= dt * 0.65;
    }

    if (!reducedMotion && particlesRef.current) {
      particlesRef.current.rotation.y += dt * 0.04;
    }

    // Lerp accent light color smoothly between roles
    if (accentLightRef.current) {
      const targetColor = ROLE_COLORS[role ?? 'IDLE'];
      accentLightRef.current.color.lerp(targetColor, scaleSpeed);
    }

    // Subtle mouse follow on camera (static pose under reduced motion)
    if (reducedMotion) {
      state.camera.position.set(0, 0, 5.4);
      state.camera.lookAt(lookOrigin);
    } else {
      cameraTarget.set(state.pointer.x * 0.55, state.pointer.y * 0.35, 5.4);
      state.camera.position.lerp(cameraTarget, Math.min(1, dt * 3));
      state.camera.lookAt(lookOrigin);
    }
  });

  return (
    <>
      <color attach="background" args={['#000000']} />
      <ambientLight intensity={0.5} />
      <pointLight ref={accentLightRef} position={[4, 4, 5]} intensity={2.2} color="#4fc3f2" />
      <pointLight position={[-4, -3, 3]} intensity={1.2} color="#4b49d9" />

      {/* IDLE: Wireframe icosahedron */}
      <group ref={idleRef} scale={role === null ? 1 : 0}>
        <mesh>
          <icosahedronGeometry args={[1.55, 1]} />
          <meshBasicMaterial color="#4fc3f2" wireframe transparent opacity={0.85} />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.95, 0]} />
          <meshStandardMaterial
            color="#4b49d9"
            emissive="#4b49d9"
            emissiveIntensity={0.45}
            flatShading
          />
        </mesh>
      </group>

      {/* STUDENT: Floating stack of cyan books / academic cards */}
      <group ref={studentRef} scale={role === 'STUDENT' ? 1 : 0}>
        <RoundedBox
          args={[2.1, 0.3, 1.45]}
          radius={0.05}
          position={[0, -0.55, 0]}
          rotation={[0.08, -0.18, 0.04]}
        >
          <meshStandardMaterial
            color="#0e0f2e"
            emissive="#4fc3f2"
            emissiveIntensity={0.45}
            roughness={0.25}
            metalness={0.5}
          />
        </RoundedBox>
        <RoundedBox
          args={[1.95, 0.3, 1.35]}
          radius={0.05}
          position={[0.08, 0, 0.05]}
          rotation={[-0.04, 0.2, -0.05]}
        >
          <meshStandardMaterial
            color="#151745"
            emissive="#4fc3f2"
            emissiveIntensity={0.65}
            roughness={0.2}
            metalness={0.55}
          />
        </RoundedBox>
        <RoundedBox
          args={[1.75, 0.28, 1.2]}
          radius={0.05}
          position={[-0.06, 0.55, -0.04]}
          rotation={[0.06, -0.08, 0.08]}
        >
          <meshStandardMaterial
            color="#4fc3f2"
            emissive="#4fc3f2"
            emissiveIntensity={0.35}
            roughness={0.2}
            metalness={0.6}
          />
        </RoundedBox>
      </group>

      {/* FACULTY: Rotating indigo torus knot */}
      <group ref={facultyRef} scale={role === 'FACULTY' ? 1 : 0}>
        <mesh>
          <torusKnotGeometry args={[1.05, 0.32, 96, 16]} />
          <meshStandardMaterial
            color="#4b49d9"
            emissive="#4b49d9"
            emissiveIntensity={0.55}
            roughness={0.22}
            metalness={0.6}
          />
        </mesh>
        <mesh scale={1.06}>
          <torusKnotGeometry args={[1.05, 0.32, 64, 10]} />
          <meshBasicMaterial color="#4fc3f2" wireframe transparent opacity={0.25} />
        </mesh>
      </group>

      {/* ADMIN: Rotating cube + inner cube + orbiting cyan/indigo rings */}
      <group ref={adminRef} scale={role === 'ADMIN' ? 1 : 0}>
        <mesh>
          <boxGeometry args={[1.45, 1.45, 1.45]} />
          <meshBasicMaterial color="#4fc3f2" wireframe transparent opacity={0.85} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.85, 0.85, 0.85]} />
          <meshStandardMaterial
            color="#4b49d9"
            emissive="#4b49d9"
            emissiveIntensity={0.6}
            roughness={0.25}
            metalness={0.6}
          />
        </mesh>
        <mesh ref={adminRing1Ref} rotation={[Math.PI / 3, 0, 0]}>
          <torusGeometry args={[1.65, 0.045, 16, 72]} />
          <meshBasicMaterial color="#4fc3f2" transparent opacity={0.85} />
        </mesh>
        <mesh ref={adminRing2Ref} rotation={[0, Math.PI / 4, Math.PI / 3]}>
          <torusGeometry args={[1.9, 0.04, 16, 72]} />
          <meshBasicMaterial color="#4b49d9" transparent opacity={0.85} />
        </mesh>
      </group>

      {/* Ambient particles */}
      <points ref={particlesRef} geometry={particleGeometry} frustumCulled={false}>
        <pointsMaterial
          transparent
          color="#4fc3f2"
          size={0.045}
          sizeAttenuation
          depthWrite={false}
          opacity={0.7}
        />
      </points>
    </>
  );
}

/**
 * Interactive 3D role showcase canvas for the left half of the Login page.
 */
export function LoginScene({ role }: LoginSceneProps) {
  return (
    <SceneCanvas interactive camera={{ position: [0, 0, 5.4], fov: 50 }} perfLabel="Login">
      <LoginSceneContent role={role} />
    </SceneCanvas>
  );
}

export default LoginScene;
