import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { animate } from 'animejs';
import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { HeroLandmarkType } from '../data/campusPlaces';

interface HeroLandmarkPropProps {
  type: HeroLandmarkType;
  roofY: number;
  isSelected: boolean;
}

/**
 * 4 Unmistakable Hero Campus Landmarks:
 * 1. Engineering Clockwork Gear ('gear'): Bold golden-brass mechanical gear with 8 distinct sculpted cogs & axle.
 * 2. Central Library Open Tome ('book'): Grand leather-bound open book with white pages & golden bookmark ribbon.
 * 3. Grand Campus Archway Gate ('arch'): Crimson & cedar campus entrance torii arch with hanging warm lanterns.
 * 4. Temple Lotus Shrine ('temple'): Sculpted golden lotus blossom pavilion with tiered petals.
 */
export const HeroLandmarkProp: React.FC<HeroLandmarkPropProps> = ({
  type,
  roofY,
  isSelected,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const animPartRef = useRef<any>(null);

  useEffect(() => {
    if (!groupRef.current) return;
    if (isSelected) {
      animate(groupRef.current.scale, {
        x: [1, 1.32, 1.15, 1.22],
        y: [1, 1.32, 1.15, 1.22],
        z: [1, 1.32, 1.15, 1.22],
        duration: 650,
        ease: 'outElastic(1, .5)',
      });
    } else {
      animate(groupRef.current.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 350,
        ease: 'outQuad',
      });
    }
  }, [isSelected]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (!animPartRef.current) return;

    if (type === 'gear') {
      animPartRef.current.rotation.z = t * 0.75;
    } else if (type === 'book') {
      animPartRef.current.position.y = 1.6 + Math.sin(t * 1.8) * 0.18;
      animPartRef.current.rotation.y = Math.sin(t * 1.2) * 0.12;
    } else if (type === 'temple') {
      animPartRef.current.rotation.y = t * 0.35;
    } else if (type === 'arch' || type === 'flagpole') {
      animPartRef.current.rotation.y = Math.sin(t * 3.2) * 0.22;
    }
  });

  if (type === 'none') return null;

  return (
    <group ref={groupRef} position={[0, roofY + 0.6, 0]}>
      {/* Heavy Stone Monument Pedestal Base */}
      <mesh position={[0, 0.28, 0]}>
        <cylinderGeometry args={[2.5, 2.8, 0.55, 16]} />
        <meshStandardMaterial color="#332042" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.62, 0]}>
        <cylinderGeometry args={[2.2, 2.5, 0.22, 16]} />
        <meshStandardMaterial color="#E2D9CC" roughness={0.7} />
      </mesh>

      {/* ==============================================================
          1. ENGINEERING MECHANICAL TECH GEAR
          (Distinct golden-brass gear with 8 sculpted cogs & axle hub!)
          ============================================================== */}
      {type === 'gear' && (
        <group position={[0, 2.6, 0]}>
          <group ref={animPartRef}>
            {/* Outer Circular Gear Rim */}
            <mesh>
              <torusGeometry args={[1.75, 0.38, 16, 32]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.65} />
            </mesh>
            {/* Center Axle Hub */}
            <mesh>
              <cylinderGeometry args={[0.75, 0.75, 0.85, 20]} />
              <meshStandardMaterial color="#D97706" roughness={0.4} metalness={0.7} />
            </mesh>
            {/* Center Shaft Hole */}
            <mesh position={[0, 0, 0.44]}>
              <circleGeometry args={[0.38, 16]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
            <mesh position={[0, 0, -0.44]}>
              <circleGeometry args={[0.38, 16]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
            {/* 8 Distinct Sculpted Tooth Cogs */}
            {Array.from({ length: 8 }).map((_, i) => {
              const angle = (i / 8) * Math.PI * 2;
              const r = 1.95;
              return (
                <group key={`cog-${i}`} rotation={[0, 0, angle]}>
                  <mesh position={[0, r, 0]}>
                    <boxGeometry args={[0.55, 0.58, 0.65]} />
                    <meshStandardMaterial color="#F59E0B" roughness={0.35} metalness={0.65} />
                  </mesh>
                  {/* Internal Spoke connecting rim to hub */}
                  <mesh position={[0, 1.0, 0]}>
                    <boxGeometry args={[0.26, 1.2, 0.35]} />
                    <meshStandardMaterial color="#D97706" roughness={0.4} metalness={0.7} />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>
      )}

      {/* ==============================================================
          2. CENTRAL LIBRARY SCHOLARLY OPEN BOOK
          (Grand leather-bound open tome with sculpted pages & ribbon!)
          ============================================================== */}
      {(type === 'book' || type === 'computer') && (
        <group ref={animPartRef} position={[0, 1.6, 0]}>
          {/* Leather Hardcover Spine & Backing */}
          <group position={[0, 0, 0]} rotation={[0.45, 0, 0]}>
            {/* Left Cover Page Block */}
            <group position={[-1.25, 0, 0]} rotation={[0, 0, 0.24]}>
              <RoundedBox args={[2.2, 0.38, 2.8]} radius={0.12} smoothness={2}>
                <meshStandardMaterial color="#FFFBF0" roughness={0.8} />
              </RoundedBox>
              {/* Outer Leather Cover (Rich Crimson) */}
              <mesh position={[-0.05, -0.22, 0]}>
                <boxGeometry args={[2.3, 0.08, 2.9]} />
                <meshStandardMaterial color="#991B1B" roughness={0.6} />
              </mesh>
              {/* Page Text Line Indents */}
              {[-0.8, -0.3, 0.2, 0.7].map((lz, li) => (
                <mesh key={`p-l-${li}`} position={[0, 0.21, lz]}>
                  <planeGeometry args={[1.6, 0.12]} />
                  <meshBasicMaterial color="#94A3B8" />
                </mesh>
              ))}
            </group>

            {/* Right Cover Page Block */}
            <group position={[1.25, 0, 0]} rotation={[0, 0, -0.24]}>
              <RoundedBox args={[2.2, 0.38, 2.8]} radius={0.12} smoothness={2}>
                <meshStandardMaterial color="#FFFBF0" roughness={0.8} />
              </RoundedBox>
              <mesh position={[0.05, -0.22, 0]}>
                <boxGeometry args={[2.3, 0.08, 2.9]} />
                <meshStandardMaterial color="#991B1B" roughness={0.6} />
              </mesh>
              {[-0.8, -0.3, 0.2, 0.7].map((rz, ri) => (
                <mesh key={`p-r-${ri}`} position={[0, 0.21, rz]}>
                  <planeGeometry args={[1.6, 0.12]} />
                  <meshBasicMaterial color="#94A3B8" />
                </mesh>
              ))}
            </group>

            {/* Center Book Spine */}
            <mesh position={[0, -0.15, 0]}>
              <cylinderGeometry args={[0.32, 0.32, 2.9, 12, 1, false, 0, Math.PI]} />
              <meshStandardMaterial color="#7F1D1D" roughness={0.6} />
            </mesh>

            {/* Golden Silk Ribbon Bookmark */}
            <mesh position={[0.2, 0.24, 0.6]} rotation={[0.1, 0, -0.15]}>
              <boxGeometry args={[0.24, 0.04, 2.0]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.4} />
            </mesh>
          </group>
        </group>
      )}

      {/* ==============================================================
          3. GRAND CAMPUS ENTRANCE TORII / ARCHWAY GATE
          (Crimson pillars, curved lintel crossbeam & hanging lanterns!)
          ============================================================== */}
      {(type === 'arch' || type === 'stage' || type === 'briefcase') && (
        <group position={[0, 0.8, 0]}>
          {/* Left Main Pillar */}
          <mesh position={[-1.75, 1.8, 0]}>
            <cylinderGeometry args={[0.28, 0.34, 3.6, 12]} />
            <meshStandardMaterial color="#DC2626" roughness={0.6} />
          </mesh>
          {/* Right Main Pillar */}
          <mesh position={[1.75, 1.8, 0]}>
            <cylinderGeometry args={[0.28, 0.34, 3.6, 12]} />
            <meshStandardMaterial color="#DC2626" roughness={0.6} />
          </mesh>

          {/* Lower Crossbeam (Nuki) */}
          <mesh position={[0, 2.7, 0]}>
            <boxGeometry args={[4.2, 0.32, 0.42]} />
            <meshStandardMaterial color="#DC2626" roughness={0.6} />
          </mesh>

          {/* Upper Sweeping Lintel Roof (Kasagi & Shimaki) */}
          <group position={[0, 3.7, 0]}>
            <RoundedBox args={[4.8, 0.45, 0.65]} radius={0.12} smoothness={2}>
              <meshStandardMaterial color="#2E1D3A" roughness={0.7} />
            </RoundedBox>
            {/* Top Roof Crest */}
            <mesh position={[0, 0.35, 0]}>
              <boxGeometry args={[5.2, 0.22, 0.72]} />
              <meshStandardMaterial color="#1E1428" roughness={0.6} />
            </mesh>
          </group>

          {/* Two Warm Amber Paper Lanterns Hanging from the Arch */}
          {[-1.1, 1.1].map((lx, li) => (
            <group key={`lan-${li}`} position={[lx, 2.15, 0]}>
              {/* String */}
              <mesh position={[0, 0.35, 0]}>
                <cylinderGeometry args={[0.02, 0.02, 0.4, 6]} />
                <meshBasicMaterial color="#1E1428" />
              </mesh>
              {/* Lantern Body */}
              <mesh>
                <sphereGeometry args={[0.32, 14, 14]} />
                <meshStandardMaterial
                  color="#FEF08A"
                  emissive="#F59E0B"
                  emissiveIntensity={1.2}
                  roughness={0.3}
                />
              </mesh>
              {/* Top and Bottom Caps */}
              <mesh position={[0, 0.32, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.08, 10]} />
                <meshStandardMaterial color="#2E1D3A" roughness={0.7} />
              </mesh>
              <mesh position={[0, -0.32, 0]}>
                <cylinderGeometry args={[0.18, 0.18, 0.08, 10]} />
                <meshStandardMaterial color="#2E1D3A" roughness={0.7} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* ==============================================================
          4. TEMPLE LOTUS SHRINE
          (Tiered octagonal pavilion with sculpted golden lotus blossom!)
          ============================================================== */}
      {(type === 'temple' || type === 'amphitheatre' || type === 'cup') && (
        <group position={[0, 0.8, 0]}>
          <group ref={animPartRef}>
            {/* Tiered Lotus Base */}
            <mesh position={[0, 0.4, 0]}>
              <cylinderGeometry args={[1.6, 2.1, 0.5, 8]} />
              <meshStandardMaterial color="#F59E0B" roughness={0.5} />
            </mesh>

            {/* 8 Sculpted Petals cupping the center */}
            {Array.from({ length: 8 }).map((_, i) => {
              const ang = (i / 8) * Math.PI * 2;
              return (
                <mesh
                  key={`petal-${i}`}
                  position={[Math.cos(ang) * 0.95, 0.95, Math.sin(ang) * 0.95]}
                  rotation={[0.35 * Math.sin(ang), -ang + Math.PI / 2, 0.35 * Math.cos(ang)]}
                  scale={[0.75, 1.15, 0.28]}
                >
                  <sphereGeometry args={[0.55, 12, 12]} />
                  <meshStandardMaterial color="#FBBF24" roughness={0.4} />
                </mesh>
              );
            })}

            {/* Radiant Golden Lotus Core Sphere */}
            <mesh position={[0, 1.25, 0]}>
              <sphereGeometry args={[0.62, 18, 18]} />
              <meshStandardMaterial
                color="#FFFBEB"
                emissive="#F59E0B"
                emissiveIntensity={1.4}
                roughness={0.2}
              />
            </mesh>
          </group>
        </group>
      )}

      {/* ==============================================================
          5. CAMPUS CLOCK TOWER / ADMIN WAVING PENNANT FLAG
          ============================================================== */}
      {type === 'flagpole' && (
        <group position={[0, 0.5, 0]}>
          {/* Flagpole Mast */}
          <mesh position={[0, 2.6, 0]}>
            <cylinderGeometry args={[0.08, 0.14, 5.2, 10]} />
            <meshStandardMaterial color="#FFFFFF" roughness={0.4} />
          </mesh>
          {/* Gold Finial Top Ball */}
          <mesh position={[0, 5.25, 0]}>
            <sphereGeometry args={[0.22, 12, 12]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.3} metalness={0.8} />
          </mesh>
          {/* Waving NAVDEX Pennant */}
          <mesh ref={animPartRef} position={[1.1, 4.4, 0]}>
            <boxGeometry args={[2.0, 1.15, 0.08]} />
            <meshStandardMaterial color="#2563EB" roughness={0.6} />
          </mesh>
        </group>
      )}
    </group>
  );
};
