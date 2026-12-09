import { RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { UserCharacterProfile } from '../store/storage';
import { UIMode } from '../store/useCampusStore';
import { worldMotionRef } from '../store/worldMotionRef';
import { getTerrainElevation } from './terrainElevation';

interface ClayCharacterProps {
  profile: UserCharacterProfile;
  uiMode: UIMode;
}

/**
 * Authentic Soft Diorama Round Clay Chibi Character:
 * - Handcrafted from tactile clay rounded primitives (big round head, chubby torso, chunky sneakers)
 * - 100% style-consistent with ClayPet.tsx (no realistic human mannequin clash!)
 * - Spring-damped squash-and-stretch walk, run, idle breathing, and victory celebration hops
 * - Supports hair styles, hats (cap, beanie, sprout), and vibrant outfit colors
 */
export const ClayCharacter: React.FC<ClayCharacterProps> = ({ profile, uiMode }) => {
  const rootRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  // Palette colors
  const skinColor = profile.skinTone || '#F4C29F';
  const outfitColor = profile.outfitColor || '#2563EB';
  const hairColor = profile.hairColor || '#241C16';
  const pantsColor = '#1E293B';
  const shoesColor = '#F8FAFC';
  const shoesAccentColor = outfitColor;

  const outfitColorObj = useMemo(() => new THREE.Color(outfitColor), [outfitColor]);
  const secondaryColor = useMemo(
    () => outfitColorObj.clone().lerp(new THREE.Color('#FFFFFF'), 0.35).getHexString(),
    [outfitColorObj]
  );

  useFrame(({ clock }) => {
    if (!rootRef.current) return;
    const t = clock.getElapsedTime();

    // World positioning + terrain elevation
    const elevation = getTerrainElevation(worldMotionRef.charX, worldMotionRef.charZ);
    rootRef.current.position.set(worldMotionRef.charX, elevation, worldMotionRef.charZ);

    // Smooth heading rotation
    const currentY = rootRef.current.rotation.y;
    let diff = worldMotionRef.charHeading - currentY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rootRef.current.rotation.y = currentY + diff * 0.18;

    const speed = worldMotionRef.charSpeedMps;
    const isMoving = speed > 0.15;
    const isCelebrating = uiMode === 'arrived';

    if (bodyRef.current && leftArmRef.current && rightArmRef.current && leftLegRef.current && rightLegRef.current) {
      if (isCelebrating) {
        // Joyful double celebration jump!
        const hop = Math.abs(Math.sin(t * 7.5)) * 0.55;
        bodyRef.current.position.y = 0.95 + hop;
        bodyRef.current.scale.set(1.0 + hop * 0.1, 1.0 - hop * 0.15, 1.0 + hop * 0.1);

        // Raised victory arms
        leftArmRef.current.rotation.x = -Math.PI * 0.75 + Math.sin(t * 10) * 0.15;
        rightArmRef.current.rotation.x = -Math.PI * 0.75 - Math.sin(t * 10) * 0.15;
        leftArmRef.current.rotation.z = 0.45;
        rightArmRef.current.rotation.z = -0.45;

        leftLegRef.current.rotation.x = 0;
        rightLegRef.current.rotation.x = 0;
      } else if (isMoving) {
        // Bouncy energetic chibi running/walking cycle
        const freq = speed > 4.5 ? 13.5 : 8.5;
        const walkCycle = Math.sin(t * freq);
        const hop = Math.abs(Math.sin(t * freq * 0.5)) * 0.18;

        bodyRef.current.position.y = 0.95 + hop;
        // Squash-and-stretch
        bodyRef.current.scale.set(1.0 - hop * 0.2, 1.0 + hop * 0.35, 1.0 - hop * 0.2);
        bodyRef.current.rotation.z = Math.sin(t * (freq * 0.5)) * 0.08;
        bodyRef.current.rotation.x = 0.12; // Forward athletic lean

        // Arms swinging inversely to legs
        leftArmRef.current.rotation.x = walkCycle * 0.65;
        rightArmRef.current.rotation.x = -walkCycle * 0.65;
        leftArmRef.current.rotation.z = 0.15;
        rightArmRef.current.rotation.z = -0.15;

        // Chunky legs swinging
        leftLegRef.current.rotation.x = -walkCycle * 0.55;
        rightLegRef.current.rotation.x = walkCycle * 0.55;

        if (headRef.current) {
          headRef.current.rotation.z = -Math.sin(t * (freq * 0.5)) * 0.06;
          headRef.current.position.y = 1.35 + Math.sin(t * freq) * 0.03;
        }
      } else {
        // Gentle breathing idle
        const breath = Math.sin(t * 2.2) * 0.03;
        bodyRef.current.position.y = 0.95 + breath;
        bodyRef.current.scale.set(1.0 + breath * 0.4, 1.0 - breath * 0.4, 1.0 + breath * 0.4);
        bodyRef.current.rotation.z = Math.sin(t * 1.5) * 0.015;
        bodyRef.current.rotation.x = 0;

        leftArmRef.current.rotation.x = Math.sin(t * 2.0) * 0.05;
        rightArmRef.current.rotation.x = -Math.sin(t * 2.0) * 0.05;
        leftArmRef.current.rotation.z = 0.12;
        rightArmRef.current.rotation.z = -0.12;

        leftLegRef.current.rotation.x = 0;
        rightLegRef.current.rotation.x = 0;

        if (headRef.current) {
          headRef.current.rotation.z = Math.sin(t * 1.8) * 0.02;
          headRef.current.position.y = 1.35;
        }
      }
    }
  });

  return (
    <group ref={rootRef} scale={1.85}>
      {/* Soft Ground Contact Shadow Decal */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[0.92, 24]} />
        <meshBasicMaterial color="#1D2440" transparent opacity={0.24} depthWrite={false} />
      </mesh>

      {/* Modern Sky Blue Active Locator Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.035, 0]}>
        <ringGeometry args={[0.95, 1.12, 32]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.4} depthWrite={false} />
      </mesh>

      {/* Chibi Character Body Hierarchy */}
      <group ref={bodyRef} position={[0, 0.95, 0]}>
        {/* ==============================================================
            1. PLUMP ROUNDED CLAY TORSO (Jacket / Hoodie / T-Shirt)
            ============================================================== */}
        <RoundedBox args={[0.95, 1.05, 0.72]} position={[0, 0.55, 0]} radius={0.32} smoothness={3}>
          <meshStandardMaterial color={outfitColor} roughness={0.65} />
        </RoundedBox>

        {/* Crisp White / Accent Chest Yoke */}
        <RoundedBox args={[0.82, 0.38, 0.74]} position={[0, 0.82, 0.02]} radius={0.16} smoothness={2}>
          <meshStandardMaterial color={`#${secondaryColor}`} roughness={0.65} />
        </RoundedBox>

        {/* Center Zipper / Placket Line */}
        <mesh position={[0, 0.52, 0.38]}>
          <planeGeometry args={[0.07, 0.65]} />
          <meshBasicMaterial color="#FFFFFF" />
        </mesh>

        {/* Dark Jogger Shorts / Waistband */}
        <RoundedBox args={[0.88, 0.32, 0.68]} position={[0, 0.12, 0]} radius={0.14} smoothness={2}>
          <meshStandardMaterial color={pantsColor} roughness={0.7} />
        </RoundedBox>

        {/* ==============================================================
            2. CHUNKY LEGS & RUNNING SNEAKERS
            ============================================================== */}
        {/* Left Leg */}
        <group ref={leftLegRef} position={[-0.26, 0.05, 0]}>
          {/* Leg limb */}
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.38, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
          {/* Chunky Running Sneaker */}
          <group position={[0, -0.42, 0.06]}>
            <RoundedBox args={[0.34, 0.24, 0.54]} radius={0.1} smoothness={2}>
              <meshStandardMaterial color={shoesColor} roughness={0.5} />
            </RoundedBox>
            {/* Sneaker Sole Accent */}
            <mesh position={[0, -0.11, 0]}>
              <boxGeometry args={[0.36, 0.05, 0.56]} />
              <meshStandardMaterial color={shoesAccentColor} roughness={0.6} />
            </mesh>
            {/* White Shoe Laces */}
            <mesh position={[0, 0.13, 0.04]} rotation={[-0.2, 0, 0]}>
              <planeGeometry args={[0.18, 0.14]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
          </group>
        </group>

        {/* Right Leg */}
        <group ref={rightLegRef} position={[0.26, 0.05, 0]}>
          <mesh position={[0, -0.22, 0]}>
            <cylinderGeometry args={[0.13, 0.13, 0.38, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
          <group position={[0, -0.42, 0.06]}>
            <RoundedBox args={[0.34, 0.24, 0.54]} radius={0.1} smoothness={2}>
              <meshStandardMaterial color={shoesColor} roughness={0.5} />
            </RoundedBox>
            <mesh position={[0, -0.11, 0]}>
              <boxGeometry args={[0.36, 0.05, 0.56]} />
              <meshStandardMaterial color={shoesAccentColor} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.13, 0.04]} rotation={[-0.2, 0, 0]}>
              <planeGeometry args={[0.18, 0.14]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
          </group>
        </group>

        {/* ==============================================================
            3. CUTE CHIBI CLAY ARMS & MITTEN HANDS
            ============================================================== */}
        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.56, 0.85, 0]}>
          {/* Shoulder sleeve */}
          <mesh position={[0, -0.18, 0]} rotation={[0, 0, 0.15]}>
            <capsuleGeometry args={[0.14, 0.36, 8, 12]} />
            <meshStandardMaterial color={outfitColor} roughness={0.65} />
          </mesh>
          {/* Forearm & Hand */}
          <mesh position={[-0.05, -0.48, 0]}>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.56, 0.85, 0]}>
          <mesh position={[0, -0.18, 0]} rotation={[0, 0, -0.15]}>
            <capsuleGeometry args={[0.14, 0.36, 8, 12]} />
            <meshStandardMaterial color={outfitColor} roughness={0.65} />
          </mesh>
          <mesh position={[0.05, -0.48, 0]}>
            <sphereGeometry args={[0.15, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
        </group>

        {/* ==============================================================
            4. BIG ADORABLE ROUND CLAY HEAD & EXPRESSIVE ANIME FACE
            ============================================================== */}
        <group ref={headRef} position={[0, 1.35, 0]}>
          {/* Main Round Clay Head */}
          <mesh>
            <sphereGeometry args={[0.88, 24, 24]} />
            <meshStandardMaterial color={skinColor} roughness={0.65} />
          </mesh>

          {/* Cute Round Clay Ears */}
          <mesh position={[-0.88, 0.05, 0]} scale={[0.4, 0.7, 0.5]}>
            <sphereGeometry args={[0.32, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>
          <mesh position={[0.88, 0.05, 0]} scale={[0.4, 0.7, 0.5]}>
            <sphereGeometry args={[0.32, 12, 12]} />
            <meshStandardMaterial color={skinColor} roughness={0.7} />
          </mesh>

          {/* Dainty Button Nose */}
          <mesh position={[0, -0.04, 0.88]}>
            <sphereGeometry args={[0.075, 10, 10]} />
            <meshStandardMaterial color={skinColor} roughness={0.6} />
          </mesh>

          {/* Big Glossy Black Bead Eyes with Dual Catchlights */}
          {[-0.28, 0.28].map((eyeX, idx) => (
            <group key={`eye-${idx}`} position={[eyeX, 0.08, 0.82]}>
              <mesh>
                <sphereGeometry args={[0.13, 14, 14]} />
                <meshBasicMaterial color="#111827" />
              </mesh>
              {/* Primary white sparkle catchlight */}
              <mesh position={[-0.035, 0.04, 0.1]}>
                <sphereGeometry args={[0.042, 8, 8]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
              {/* Secondary micro sparkle catchlight */}
              <mesh position={[0.04, -0.03, 0.09]}>
                <sphereGeometry args={[0.022, 8, 8]} />
                <meshBasicMaterial color="#FFFFFF" />
              </mesh>
            </group>
          ))}

          {/* Rosy Pastel Blush Cheeks */}
          <mesh position={[-0.48, -0.09, 0.75]} scale={[1.2, 0.75, 0.5]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshBasicMaterial color="#F47280" transparent opacity={0.65} />
          </mesh>
          <mesh position={[0.48, -0.09, 0.75]} scale={[1.2, 0.75, 0.5]}>
            <sphereGeometry args={[0.14, 12, 12]} />
            <meshBasicMaterial color="#F47280" transparent opacity={0.65} />
          </mesh>

          {/* Sweet Expressive Clay Smile */}
          <mesh position={[0, -0.22, 0.84]} rotation={[0.08, 0, 0]}>
            <capsuleGeometry args={[0.035, 0.22, 4, 8]} />
            <meshBasicMaterial color="#881337" />
          </mesh>

          {/* ==============================================================
              5. STYLIZED CLAY HAIR (Matches Profile)
              ============================================================== */}
          <group position={[0, 0.15, 0]}>
            {/* Hair Base Cap */}
            <mesh position={[0, 0.12, -0.08]}>
              <sphereGeometry args={[0.92, 22, 22, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
              <meshStandardMaterial color={hairColor} roughness={0.7} />
            </mesh>

            {profile.hairStyle === 'pompadour' && (
              /* High-Volume Front Swoop */
              <mesh position={[0, 0.78, 0.45]} rotation={[-0.35, 0, 0]}>
                <capsuleGeometry args={[0.32, 0.65, 8, 12]} />
                <meshStandardMaterial color={hairColor} roughness={0.7} />
              </mesh>
            )}

            {profile.hairStyle === 'ponytail' && (
              /* High Perky Ponytail Puff */
              <group position={[0, 0.65, -0.85]}>
                <mesh rotation={[-0.6, 0, 0]}>
                  <capsuleGeometry args={[0.26, 0.75, 8, 12]} />
                  <meshStandardMaterial color={hairColor} roughness={0.7} />
                </mesh>
                <mesh position={[0, 0.38, 0.15]}>
                  <sphereGeometry args={[0.14, 8, 8]} />
                  <meshStandardMaterial color={outfitColor} roughness={0.5} />
                </mesh>
              </group>
            )}

            {profile.hairStyle === 'buns' && (
              /* Two Sweet Space Buns */
              <>
                <mesh position={[-0.72, 0.75, -0.1]}>
                  <sphereGeometry args={[0.36, 12, 12]} />
                  <meshStandardMaterial color={hairColor} roughness={0.7} />
                </mesh>
                <mesh position={[0.72, 0.75, -0.1]}>
                  <sphereGeometry args={[0.36, 12, 12]} />
                  <meshStandardMaterial color={hairColor} roughness={0.7} />
                </mesh>
              </>
            )}

            {profile.hairStyle === 'spiky' && (
              /* Anime Spiky Tuft Crown */
              <>
                {[-0.35, 0, 0.35].map((sx, idx) => (
                  <mesh
                    key={`spike-${idx}`}
                    position={[sx, 0.88, 0.15]}
                    rotation={[0.25, 0, (idx - 1) * 0.28]}
                  >
                    <coneGeometry args={[0.22, 0.55, 6]} />
                    <meshStandardMaterial color={hairColor} roughness={0.7} />
                  </mesh>
                ))}
              </>
            )}
          </group>

          {/* ==============================================================
              6. HEADWEAR (Runner Cap / Beanie / Sprout)
              ============================================================== */}
          {profile.hatStyle === 'cap' && (
            <group position={[0, 0.42, 0.05]} rotation={[-0.08, 0, 0]}>
              {/* Cap Dome */}
              <mesh position={[0, 0.18, 0]}>
                <sphereGeometry args={[0.95, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.48]} />
                <meshStandardMaterial color={outfitColor} roughness={0.6} />
              </mesh>
              {/* Curved Athletic Visor */}
              <mesh position={[0, 0.1, 0.72]} rotation={[0.28, 0, 0]}>
                <boxGeometry args={[0.92, 0.07, 0.65]} />
                <meshStandardMaterial color={outfitColor} roughness={0.6} />
              </mesh>
              {/* Top Accent Button */}
              <mesh position={[0, 0.65, 0]}>
                <sphereGeometry args={[0.08, 10, 10]} />
                <meshStandardMaterial color="#FFFFFF" roughness={0.5} />
              </mesh>
            </group>
          )}

          {profile.hatStyle === 'beanie' && (
            <group position={[0, 0.45, 0]}>
              {/* Beanie Knit Dome */}
              <mesh position={[0, 0.28, 0]}>
                <sphereGeometry args={[0.96, 22, 20, 0, Math.PI * 2, 0, Math.PI * 0.54]} />
                <meshStandardMaterial color={hairColor} roughness={0.8} />
              </mesh>
              {/* Rolled Cuff Ring */}
              <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.94, 0.14, 8, 24]} />
                <meshStandardMaterial color={hairColor} roughness={0.8} />
              </mesh>
            </group>
          )}

          {profile.hatStyle === 'sprout' && (
            <group position={[0, 0.92, 0]}>
              {/* Stem */}
              <mesh position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.045, 0.06, 0.38, 8]} />
                <meshStandardMaterial color="#10B981" roughness={0.4} />
              </mesh>
              {/* Left Leaf */}
              <mesh position={[-0.14, 0.34, 0]} rotation={[0, 0, 0.45]} scale={[1.4, 0.4, 0.8]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color="#34D399" roughness={0.3} />
              </mesh>
              {/* Right Leaf */}
              <mesh position={[0.14, 0.34, 0]} rotation={[0, 0, -0.45]} scale={[1.4, 0.4, 0.8]}>
                <sphereGeometry args={[0.13, 8, 8]} />
                <meshStandardMaterial color="#34D399" roughness={0.3} />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
};
