import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * CampusLivingDetails:
 * Brings the 3D diorama to life with gentle organic motion:
 * 1. 4 Gliding Campus Swallows / Birds circling high in the sky
 * 2. Canteen Chimney Steam rising above the cafeteria
 * 3. Two friendly Student NPCs with charming idle animations
 */
export const CampusLivingDetails: React.FC = () => {
  const birdsRef = useRef<THREE.Group>(null);
  const steamPuffsRef = useRef<Array<THREE.Mesh | null>>([]);
  const student1Ref = useRef<THREE.Group>(null);
  const student2Ref = useRef<THREE.Group>(null);

  // 4 Birds initial angular offsets and flight radii
  const birds = useMemo(
    () => [
      { radius: 65, speed: 0.28, height: 26, phase: 0 },
      { radius: 72, speed: 0.24, height: 29, phase: Math.PI * 0.5 },
      { radius: 58, speed: 0.32, height: 27, phase: Math.PI * 1.1 },
      { radius: 80, speed: 0.22, height: 31, phase: Math.PI * 1.6 },
    ],
    []
  );

  // Steam puffs above canteen
  const steamCount = 5;
  const initialSteam = useMemo(
    () => Array.from({ length: steamCount }, (_, i) => i / steamCount),
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // 1. Gently circling birds
    if (birdsRef.current) {
      birdsRef.current.children.forEach((birdGroup, i) => {
        const b = birds[i];
        if (!b) return;
        const angle = t * b.speed + b.phase;
        const bx = Math.cos(angle) * b.radius;
        const bz = Math.sin(angle) * b.radius;
        const by = b.height + Math.sin(t * 1.5 + i) * 1.2;
        birdGroup.position.set(bx, by, bz);
        birdGroup.rotation.y = -angle - Math.PI / 2;

        // Wing flapping
        const leftWing = birdGroup.getObjectByName('left-wing');
        const rightWing = birdGroup.getObjectByName('right-wing');
        const wingFlap = Math.sin(t * 10 + i * 2) * 0.45;
        if (leftWing) leftWing.rotation.z = wingFlap;
        if (rightWing) rightWing.rotation.z = -wingFlap;
      });
    }

    // 2. Rising Canteen Steam Puffs
    steamPuffsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const progress = ((t * 0.45 + initialSteam[idx]) % 1);
      mesh.position.y = 8.8 + progress * 3.8;
      mesh.position.x = 22 + Math.sin(t * 1.8 + idx) * 0.35;
      mesh.position.z = -18 + Math.cos(t * 1.5 + idx) * 0.35;
      const scale = 0.25 + progress * 0.65;
      mesh.scale.set(scale, scale * 0.85, scale);
      const mat = mesh.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = Math.max(0, 0.65 * (1 - progress));
      }
    });

    // 3. Student NPCs Idle Bob
    if (student1Ref.current) {
      student1Ref.current.position.y = 0.55 + Math.sin(t * 2.4) * 0.03;
    }
    if (student2Ref.current) {
      student2Ref.current.position.y = 0.55 + Math.sin(t * 2.2 + 1) * 0.03;
      student2Ref.current.rotation.y = Math.sin(t * 1.2) * 0.15;
    }
  });

  return (
    <group>
      {/* ==============================================================
          1. 4 GLIDING CAMPUS BIRDS IN SKY
          ============================================================== */}
      <group ref={birdsRef}>
        {birds.map((_, i) => (
          <group key={`bird-${i}`}>
            {/* Bird Little Body */}
            <mesh>
              <sphereGeometry args={[0.32, 8, 8]} />
              <meshBasicMaterial color="#1E293B" />
            </mesh>
            {/* Left Wing */}
            <mesh name="left-wing" position={[-0.45, 0.05, 0]}>
              <boxGeometry args={[0.75, 0.06, 0.35]} />
              <meshBasicMaterial color="#334155" />
            </mesh>
            {/* Right Wing */}
            <mesh name="right-wing" position={[0.45, 0.05, 0]}>
              <boxGeometry args={[0.75, 0.06, 0.35]} />
              <meshBasicMaterial color="#334155" />
            </mesh>
          </group>
        ))}
      </group>

      {/* ==============================================================
          2. RISING CANTEEN CHIMNEY STEAM (Near Cafeteria at x: 22, z: -18)
          ============================================================== */}
      <group>
        {initialSteam.map((_, idx) => (
          <mesh
            key={`steam-${idx}`}
            ref={(el) => {
              steamPuffsRef.current[idx] = el;
            }}
            position={[22, 8.8, -18]}
          >
            <sphereGeometry args={[0.65, 8, 8]} />
            <meshBasicMaterial color="#FFFFFF" transparent opacity={0.5} depthWrite={false} />
          </mesh>
        ))}
      </group>

      {/* ==============================================================
          3. FRIENDLY STUDENT NPCS
          ============================================================== */}
      {/* NPC 1: Sitting student reading near Library Plaza */}
      <group position={[-38, 0, -22]}>
        {/* Wooden Campus Garden Bench */}
        <RoundedBox args={[3.2, 0.65, 1.2]} position={[0, 0.42, 0]} radius={0.08}>
          <meshStandardMaterial color="#854D0E" roughness={0.7} />
        </RoundedBox>
        {/* Student Chibi */}
        <group ref={student1Ref} position={[0, 0.55, 0.15]}>
          {/* Torso in Yellow Sweater */}
          <RoundedBox args={[0.85, 0.85, 0.65]} position={[0, 0.45, 0]} radius={0.25}>
            <meshStandardMaterial color="#FBBF24" roughness={0.65} />
          </RoundedBox>
          {/* Head */}
          <mesh position={[0, 1.15, 0]}>
            <sphereGeometry args={[0.55, 16, 16]} />
            <meshStandardMaterial color="#F4C29F" roughness={0.65} />
          </mesh>
          {/* Dark Hair */}
          <mesh position={[0, 1.35, -0.05]}>
            <sphereGeometry args={[0.58, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#1E1428" roughness={0.7} />
          </mesh>
          {/* Open Notebook on lap */}
          <mesh position={[0, 0.48, 0.42]} rotation={[-0.45, 0, 0]}>
            <boxGeometry args={[0.65, 0.04, 0.52]} />
            <meshStandardMaterial color="#FFFBEB" roughness={0.6} />
          </mesh>
        </group>
      </group>

      {/* NPC 2: Standing student near Academic Plaza */}
      <group position={[28, 0, 36]}>
        <group ref={student2Ref} position={[0, 0.55, 0]}>
          {/* Torso in Emerald Hoodie */}
          <RoundedBox args={[0.85, 0.85, 0.65]} position={[0, 0.45, 0]} radius={0.25}>
            <meshStandardMaterial color="#10B981" roughness={0.65} />
          </RoundedBox>
          {/* Head */}
          <mesh position={[0, 1.15, 0]}>
            <sphereGeometry args={[0.55, 16, 16]} />
            <meshStandardMaterial color="#E59866" roughness={0.65} />
          </mesh>
          {/* Maroon Beanie */}
          <mesh position={[0, 1.38, 0]}>
            <sphereGeometry args={[0.58, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#991B1B" roughness={0.7} />
          </mesh>
          {/* Messenger Satchel Bag */}
          <mesh position={[0.42, 0.35, 0.1]} rotation={[0, 0, 0.2]}>
            <boxGeometry args={[0.32, 0.45, 0.22]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
