import { Html, MapControls, PerformanceMonitor, RoundedBox } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { animate } from 'animejs';
import { Sparkles } from 'lucide-react';
import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CAMPUS_PLACES, CampusPlace, PLACES_BY_ID } from '../data/campusPlaces';
import {
  DEFAULT_CAMPUS_GRAPH,
  detourSegmentAroundBuildings,
  findNearestPlaceId,
} from '../navigation/campusGraph';
import { distanceXZ } from '../navigation/projection';
import { useCampusStore } from '../store/useCampusStore';
import { worldMotionRef } from '../store/worldMotionRef';
import { BrunoSimonScenicElements } from './BrunoSimonScenicElements';
import { ClayCharacter } from './ClayCharacter';
import { ClayPet } from './ClayPet';
import { HeroLandmarkProp } from './HeroLandmarkProp';
import { InstancedPawTrail } from './InstancedPawTrail';
import { InstancedTrees } from './InstancedTrees';
import { LeafParticlesAndTrails } from './LeafParticlesAndTrails';
import { CampusLivingDetails } from './CampusLivingDetails';
import { getTerrainElevation } from './terrainElevation';

/**
 * 3D Pedestal Stage for "CHOOSE YOUR STYLE" (`onboarding-avatar` & `onboarding-pet`):
 * Crisp WalkWin / Nintendo-inspired sunny daytime podium:
 * - Sleek circular white podium stage with beveled satin finish and warm drop shadow
 * - Vibrant WalkWin orange (#FF5B00) and golden amber concentric accent rings
 * - Open sunny daytime sky without any dark cyclorama wall
 */
const ChooseYourStylePedestal: React.FC<{ visible: boolean }> = ({ visible }) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (!visible || !groupRef.current) return;
    groupRef.current.position.set(worldMotionRef.charX + 0.9, 0.04, worldMotionRef.charZ + 0.2);
    if (ringRef.current) {
      ringRef.current.rotation.z = clock.getElapsedTime() * 0.25;
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {/* Soft Ground Contact Shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[5.2, 48]} />
        <meshBasicMaterial color="#0F172A" transparent opacity={0.18} depthWrite={false} />
      </mesh>

      {/* Raised Sleek White Studio Podium Platform */}
      <mesh position={[0, 0.1, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[4.2, 4.4, 0.2, 64]} />
        <meshStandardMaterial
          color="#FFFFFF"
          roughness={0.45}
        />
      </mesh>

      {/* Outer WalkWin Energetic Orange Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.21, 0]}>
        <ringGeometry args={[3.8, 4.15, 64]} />
        <meshBasicMaterial color="#FF5B00" />
      </mesh>

      {/* Inner Golden Compass Ring */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.215, 0]}>
        <ringGeometry args={[2.8, 2.95, 64]} />
        <meshBasicMaterial color="#FBBF24" transparent opacity={0.8} />
      </mesh>

      {/* Center Rotating Compass Motif */}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.22, 0]}>
        <ringGeometry args={[0.9, 1.15, 48]} />
        <meshBasicMaterial color="#38BDF8" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.218, 0]}>
        <planeGeometry args={[5.6, 0.08]} />
        <meshBasicMaterial color="#38BDF8" transparent opacity={0.65} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.222, 0]}>
        <circleGeometry args={[0.85, 32]} />
        <meshBasicMaterial color="#FFFFFF" />
      </mesh>
    </group>
  );
};

/**
 * Colorful Winding Topographic Contour Ribbons (Bruno Simon Sunset Tones)
 */
const WoodlandContourRibbons: React.FC = () => {
  const rings = useMemo(
    () => [
      { x: -45, z: -60, r: 34, color: '#F47280' }, // Coral Pink
      { x: 52, z: -40, r: 42, color: '#FBBF24' }, // Sunny Gold
      { x: -30, z: 45, r: 38, color: '#60A5FA' }, // Electric Blue
      { x: 45, z: 65, r: 32, color: '#A855F7' }, // Royal Violet
      { x: 0, z: -110, r: 28, color: '#34D399' }, // Soft Mint
    ],
    []
  );

  return (
    <group position={[0, 0.02, 0]}>
      {rings.map((ring, idx) => (
        <mesh key={idx} rotation={[-Math.PI / 2, 0, 0]} position={[ring.x, 0, ring.z]}>
          <ringGeometry args={[ring.r, ring.r + 0.55, 64]} />
          <meshBasicMaterial color={ring.color} transparent opacity={0.65} />
        </mesh>
      ))}
    </group>
  );
};

/**
 * Renders obstacle-free warm sandstone walkway avenues with raised dark plum stone curbs
 * and circular entrance courtyards at every building's front door (`place.entranceVisualPos`).
 */
const CampusWalkwayMesh: React.FC = () => {
  const segments = useMemo(() => {
    const out: Array<{
      id: string;
      midX: number;
      midY: number;
      midZ: number;
      len: number;
      angle: number;
      pitch: number;
    }> = [];

    DEFAULT_CAMPUS_GRAPH.edges.forEach((edge, idx) => {
      const nodeA = DEFAULT_CAMPUS_GRAPH.nodes[edge.from];
      const nodeB = DEFAULT_CAMPUS_GRAPH.nodes[edge.to];
      if (!nodeA || !nodeB) return;

      const chain = detourSegmentAroundBuildings(
        nodeA.visualWalkPos,
        nodeB.visualWalkPos,
        2.0
      );

      for (let i = 0; i < chain.length - 1; i++) {
        const a = chain[i];
        const b = chain[i + 1];
        const totalLen = distanceXZ(a, b);
        if (totalLen < 0.5) continue;

        const stepCount = Math.max(1, Math.ceil(totalLen / 2.0));

        for (let s = 0; s < stepCount; s++) {
          const u1 = s / stepCount;
          const u2 = (s + 1) / stepCount;

          const p1x = a.x + (b.x - a.x) * u1;
          const p1z = a.z + (b.z - a.z) * u1;
          const p2x = a.x + (b.x - a.x) * u2;
          const p2z = a.z + (b.z - a.z) * u2;

          const subLen = distanceXZ({ x: p1x, z: p1z }, { x: p2x, z: p2z });
          const mx = (p1x + p2x) * 0.5;
          const mz = (p1z + p2z) * 0.5;

          const y1 = getTerrainElevation(p1x, p1z);
          const y2 = getTerrainElevation(p2x, p2z);
          const my = (y1 + y2) * 0.5;

          const elevDiff = y2 - y1;
          const rawPitch = (y1 > 0.02 || y2 > 0.02) && subLen > 0.1 ? -Math.atan2(elevDiff, subLen) : 0;
          const pitch = Math.max(-0.05, Math.min(0.05, rawPitch));
          const angle = Math.atan2(b.x - a.x, b.z - a.z);

          out.push({
            id: `${edge.from}-${edge.to}-${idx}-${i}-${s}`,
            midX: mx,
            midY: my,
            midZ: mz,
            len: subLen + (stepCount > 1 ? 0.35 : 0),
            angle,
            pitch,
          });
        }
      }
    });
    return out;
  }, []);

  return (
    <group position={[0, 0.05, 0]}>
      {segments.map((seg) => (
        <group
          key={seg.id}
          position={[seg.midX, seg.midY, seg.midZ]}
          rotation={[seg.pitch, seg.angle, 0]}
        >
          {/* Distinct Warm Stone Curb (Rich, defined path border with great contrast) */}
          <mesh position={[0, -0.01, 0]}>
            <boxGeometry args={[3.6, 0.07, seg.len + 0.6]} />
            <meshStandardMaterial color="#B89368" roughness={0.88} />
          </mesh>
          {/* Pedestrian Cobblestone Pavement (Warm Golden Sandstone, clear readable structure!) */}
          <mesh position={[0, 0.03, 0]}>
            <boxGeometry args={[3.2, 0.08, seg.len + 0.5]} />
            <meshStandardMaterial
              color="#EAD5B2"
              roughness={0.8}
            />
          </mesh>
        </group>
      ))}

      {CAMPUS_PLACES.map((place) => {
        const apronLen =
          place.entranceVisualPos.z -
          (place.visualPos.z + place.footprintSize.depth * 0.5);
        const plazaY = getTerrainElevation(
          place.entranceVisualPos.x,
          place.entranceVisualPos.z
        );
        return (
          <group key={`plaza-${place.id}`} position={[0, plazaY, 0]}>
            {/* Plaza Outer Curb (Warm Natural Stone) */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[place.entranceVisualPos.x, 0.02, place.entranceVisualPos.z]}
            >
              <circleGeometry args={[3.6, 24]} />
              <meshStandardMaterial color="#B89368" roughness={0.88} />
            </mesh>
            {/* Plaza Paving (Warm Golden Sandstone) */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[place.entranceVisualPos.x, 0.04, place.entranceVisualPos.z]}
            >
              <circleGeometry args={[3.2, 24]} />
              <meshStandardMaterial color="#EAD5B2" roughness={0.8} />
            </mesh>
            {apronLen > 0.5 && (
              <mesh
                position={[
                  place.entranceVisualPos.x,
                  0.03,
                  place.visualPos.z + place.footprintSize.depth * 0.5 + apronLen * 0.5,
                ]}
              >
                <boxGeometry args={[3.2, 0.08, apronLen + 0.4]} />
                <meshStandardMaterial color="#EAD5B2" roughness={0.8} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};

function selectTopThreeSignposts(
  currentBlockId: string,
  selectedPlaceId: string | null
): CampusPlace[] {
  const chosenIds = new Set<string>();
  const result: CampusPlace[] = [];

  const pushIfValid = (id: string | null) => {
    if (!id || chosenIds.has(id) || result.length >= 3) return;
    const place = PLACES_BY_ID[id];
    if (place) {
      chosenIds.add(id);
      result.push(place);
    }
  };

  pushIfValid(selectedPlaceId);
  pushIfValid(currentBlockId);

  const focusPos =
    PLACES_BY_ID[selectedPlaceId ?? currentBlockId]?.visualPos ?? { x: 0, z: 0 };

  const sortedLandmarks = CAMPUS_PLACES.filter((p) => !chosenIds.has(p.id)).sort((a, b) => {
    const heroBonusA = a.landmarkType !== 'none' ? -25 : 0;
    const heroBonusB = b.landmarkType !== 'none' ? -25 : 0;
    const distA = distanceXZ(a.visualPos, focusPos) + heroBonusA;
    const distB = distanceXZ(b.visualPos, focusPos) + heroBonusB;
    return distA - distB;
  });

  for (const candidate of sortedLandmarks) {
    if (result.length >= 3) break;
    pushIfValid(candidate.id);
  }

  return result;
}

/**
 * 60fps Walk Simulator + Camera Controller
 */
const WorldSimulationAndCamera: React.FC = () => {
  const { camera } = useThree();
  const controlsRef = useRef<any>(null);
  const lastSyncTimeRef = useRef(0);
  const cameraFlyUntilRef = useRef<number>(Infinity);

  const uiMode = useCampusStore((s) => s.uiMode);
  const selectedPlaceId = useCampusStore((s) => s.selectedPlaceId);
  const currentBlockId = useCampusStore((s) => s.currentBlockId);
  const activeRoute = useCampusStore((s) => s.activeRoute);
  const demoSpeed = useCampusStore((s) => s.demoSpeed);
  const syncWalkProgressFromFrame = useCampusStore((s) => s.syncWalkProgressFromFrame);
  const triggerArrival = useCampusStore((s) => s.triggerArrival);

  const studioSpinHeadingRef = useRef(0);
  const isStudioDraggingRef = useRef(false);
  const studioDragStartXRef = useRef(0);
  const studioStartHeadingRef = useRef(0);

  useEffect(() => {
    cameraFlyUntilRef.current = performance.now() + 1800;
  }, [currentBlockId, selectedPlaceId, uiMode]);

  // Allows 1-swipe 180° rotation of the avatar in the style studio
  useEffect(() => {
    if (uiMode !== 'onboarding-avatar' && uiMode !== 'onboarding-pet') return;

    const handlePointerDown = (e: PointerEvent) => {
      if (e.clientY > window.innerHeight * 0.72) return;
      isStudioDraggingRef.current = true;
      studioDragStartXRef.current = e.clientX;
      studioStartHeadingRef.current = studioSpinHeadingRef.current;
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!isStudioDraggingRef.current) return;
      const dx = e.clientX - studioDragStartXRef.current;
      // Calibrated 1-swipe = 90° turn (~196px = 1.57 rad)
      const sensitivity = 0.008;
      studioSpinHeadingRef.current = studioStartHeadingRef.current + dx * sensitivity;
    };

    const handlePointerUp = () => {
      isStudioDraggingRef.current = false;
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [uiMode]);

  useFrame(({ clock }, delta) => {
    const clampedDelta = Math.min(0.1, delta);
    const now = clock.getElapsedTime();

    const location = useCampusStore.getState();
    if (!location.demoMode && (uiMode === 'walk' || uiMode === 'explore' || uiMode === 'arrived')) {
      const fix = location.liveFix;
      worldMotionRef.charSpeedMps = 0;
      if (fix) {
        const dx = fix.world.x - worldMotionRef.charX;
        const dz = fix.world.z - worldMotionRef.charZ;
        const blend = 1 - Math.exp(-8 * clampedDelta);
        worldMotionRef.charX += dx * blend;
        worldMotionRef.charZ += dz * blend;
        if (Math.hypot(dx, dz) > 0.2) {
          worldMotionRef.charHeading = Math.atan2(dx, dz);
          worldMotionRef.charSpeedMps = Math.min(2, Math.hypot(dx, dz));
          worldMotionRef.ringBuffer.push({ x: worldMotionRef.charX, z: worldMotionRef.charZ }, worldMotionRef.charHeading);
        }
      }
    } else if (uiMode === 'walk' && activeRoute && activeRoute.pawTrailPoints.length > 1) {
      const pts = activeRoute.pawTrailPoints;
      const totalRouteDist = pts[pts.length - 1].distFromStart;

      if (demoSpeed === 0) {
        worldMotionRef.charSpeedMps = 0;
      } else {
        const effectiveSpeedMps = demoSpeed === 4 ? 16.5 : 4.2;
        worldMotionRef.charSpeedMps = effectiveSpeedMps;
        worldMotionRef.walkDistAlongRoute = Math.min(
          totalRouteDist,
          worldMotionRef.walkDistAlongRoute + effectiveSpeedMps * clampedDelta
        );

        const d = worldMotionRef.walkDistAlongRoute;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i];
          const b = pts[i + 1];
          if (d >= a.distFromStart && d <= b.distFromStart) {
            const span = Math.max(1e-4, b.distFromStart - a.distFromStart);
            const t = (d - a.distFromStart) / span;
            worldMotionRef.charX = a.x + (b.x - a.x) * t;
            worldMotionRef.charZ = a.z + (b.z - a.z) * t;
            worldMotionRef.charHeading = a.heading;
            worldMotionRef.ringBuffer.push(
              { x: worldMotionRef.charX, z: worldMotionRef.charZ },
              a.heading
            );
            break;
          }
        }

        if (now - lastSyncTimeRef.current >= 0.5) {
          lastSyncTimeRef.current = now;
          const nearest = findNearestPlaceId({
            x: worldMotionRef.charX,
            z: worldMotionRef.charZ,
          });
          syncWalkProgressFromFrame(d, nearest.placeId);
        }

        if (d >= totalRouteDist - 1.2) {
          worldMotionRef.charSpeedMps = 0;
          triggerArrival();
        }
      }
    } else {
      worldMotionRef.charSpeedMps = 0;
      if (uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet') {
        let diff = studioSpinHeadingRef.current - worldMotionRef.charHeading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        worldMotionRef.charHeading += diff * 0.24;
      }
    }

    // Camera Mode Transitions
    if (uiMode === 'auth') {
      // Close-up 3D Bust Camera for Login Mode
      const cx = worldMotionRef.charX;
      const cz = worldMotionRef.charZ;
      const desiredCam = new THREE.Vector3(cx, 2.55, cz + 9.2);
      camera.position.lerp(desiredCam, 0.14);
      camera.lookAt(cx, 2.05, cz);
    } else if (uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet') {
      // "CHOOSE YOUR STYLE" Full-Body Pedestal Showcase Camera (Matches Pokémon GO Style Reference!)
      // Frames the full character + pet standing on the glowing pedestal in the top 72% of the screen
      const midX = worldMotionRef.charX + 0.85;
      const midZ = worldMotionRef.charZ;
      const desiredCam = new THREE.Vector3(midX, 2.65, midZ + 9.6);
      camera.position.lerp(desiredCam, 0.12);

      worldMotionRef.cameraTargetX += (midX - worldMotionRef.cameraTargetX) * 0.16;
      worldMotionRef.cameraTargetZ += (midZ - worldMotionRef.cameraTargetZ) * 0.16;
      camera.lookAt(worldMotionRef.cameraTargetX, 1.55, worldMotionRef.cameraTargetZ);
      if (controlsRef.current) {
        controlsRef.current.target.set(
          worldMotionRef.cameraTargetX,
          1.55,
          worldMotionRef.cameraTargetZ
        );
      }
    } else if (uiMode === 'walk') {
      // Over-the-Shoulder Walk Chase Camera (Brought in closer and hero-focused)
      const chaseDist = 13.5;
      const chaseHeight = 8.5;
      const rightOffset = 2.8;
      const sinH = Math.sin(worldMotionRef.charHeading);
      const cosH = Math.cos(worldMotionRef.charHeading);

      const camX = worldMotionRef.charX - sinH * chaseDist + cosH * rightOffset;
      const camZ = worldMotionRef.charZ - cosH * chaseDist - sinH * rightOffset;
      camera.position.lerp(new THREE.Vector3(camX, chaseHeight, camZ), 0.085);

      const lookAheadX = worldMotionRef.charX + sinH * 5.5 + cosH * 0.6;
      const lookAheadZ = worldMotionRef.charZ + cosH * 5.5 - sinH * 0.6;
      worldMotionRef.cameraTargetX += (lookAheadX - worldMotionRef.cameraTargetX) * 0.12;
      worldMotionRef.cameraTargetZ += (lookAheadZ - worldMotionRef.cameraTargetZ) * 0.12;
      camera.lookAt(worldMotionRef.cameraTargetX, 2.0, worldMotionRef.cameraTargetZ);
    } else {
      // Explore / Fly-to Diorama Mode (Brought 2.5x closer with tight framing!)
      const focusId = selectedPlaceId ?? currentBlockId;
      const focusPlace = PLACES_BY_ID[focusId];
      if (focusPlace) {
        const zBias = selectedPlaceId ? 5 : 3;
        const targetX = focusPlace.visualPos.x;
        const targetZ = focusPlace.entranceVisualPos.z + zBias;

        worldMotionRef.cameraTargetX += (targetX - worldMotionRef.cameraTargetX) * 0.09;
        worldMotionRef.cameraTargetZ += (targetZ - worldMotionRef.cameraTargetZ) * 0.09;

        if (controlsRef.current) {
          controlsRef.current.target.set(
            worldMotionRef.cameraTargetX,
            1.8,
            worldMotionRef.cameraTargetZ
          );
          controlsRef.current.update();
        }

        if (performance.now() < cameraFlyUntilRef.current) {
          const desiredCam = new THREE.Vector3(targetX + 8.5, 14.5, targetZ + 15.5);
          camera.position.lerp(desiredCam, 0.085);
        }
      }
    }
  });

  return (
    <MapControls
      ref={controlsRef}
      enabled={uiMode === 'explore' || uiMode === 'arrived'}
      enableDamping
      dampingFactor={0.12}
      rotateSpeed={1.35}
      panSpeed={1.8}
      zoomSpeed={1.5}
      minDistance={8}
      maxDistance={48}
      minPolarAngle={Math.PI / 4.8}
      maxPolarAngle={Math.PI / 2.75}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      mouseButtons={{
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      }}
    />
  );
};

/**
 * Animated 3D Campus Building with Anime.js Kinetic Bounce
 * Gives buildings a tactile squash-and-stretch elastic pop when selected.
 */
const CampusBuilding: React.FC<{
  place: CampusPlace;
  isSelected: boolean;
  isCurrent: boolean;
  onSelect: (id: string) => void;
}> = ({ place, isSelected, isCurrent, onSelect }) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const { width, depth } = place.footprintSize;
  // Scaled height so buildings clearly tower over trees!
  const height = Math.max(7.8, place.footprintSize.height * 1.25);
  const halfD = depth * 0.5;
  const halfW = width * 0.5;

  useEffect(() => {
    if (isSelected && groupRef.current) {
      animate(groupRef.current.scale, {
        x: [1, 1.07, 0.96, 1.02, 1],
        y: [1, 0.88, 1.15, 0.98, 1],
        z: [1, 1.07, 0.96, 1.02, 1],
        duration: 720,
        ease: 'outElastic(1, .45)',
      });
    }
  }, [isSelected]);

  useFrame(({ clock }) => {
    if ((isSelected || isCurrent) && ringRef.current) {
      const t = clock.getElapsedTime();
      const pulse = 1.0 + Math.sin(t * 3.5) * 0.05;
      ringRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[place.visualPos.x, 0, place.visualPos.z]}
      rotation={[0, place.rotationY, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(place.id);
      }}
    >
      {(isSelected || isCurrent) && (
        <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.11, 0]}>
          <ringGeometry
            args={[
              Math.max(width, depth) * 0.56,
              Math.max(width, depth) * 0.65,
              32,
            ]}
          />
          <meshBasicMaterial
            color={isSelected ? '#F2C12E' : '#FFFFFF'}
            transparent
            opacity={0.9}
          />
        </mesh>
      )}

      {/* Building Base Plinth (Clean Stone Trim) */}
      <RoundedBox
        args={[width + 0.6, 0.6, depth + 0.6]}
        position={[0, 0.3, 0]}
        radius={0.2}
        smoothness={2}
      >
        <meshStandardMaterial color="#2E1D3A" roughness={0.85} />
      </RoundedBox>

      {/* Main Building Stucco Body (Optimized Standard Material) */}
      <RoundedBox
        args={[width, height, depth]}
        position={[0, height * 0.5 + 0.3, 0]}
        radius={0.5}
        smoothness={3}
      >
        <meshStandardMaterial
          color={isSelected ? '#FFFFFF' : '#FFFBF4'}
          roughness={0.7}
        />
      </RoundedBox>

      {/* Upper Parapet Trim */}
      <RoundedBox
        args={[width + 0.4, 0.35, depth + 0.4]}
        position={[0, height + 0.18, 0]}
        radius={0.12}
        smoothness={2}
      >
        <meshStandardMaterial color="#EDE5D8" roughness={0.75} />
      </RoundedBox>

      {/* Varied Architectural Roofs (Academic Gable, Admin Mansard, Tech Flat, Temple Pagoda) */}
      {place.id === 'TEMP' ? (
        /* Pagoda Multi-Tier Shrine Roof */
        <group position={[0, height + 0.7, 0]}>
          <mesh rotation={[0, Math.PI / 4, 0]}>
            <cylinderGeometry args={[0.5, Math.max(width, depth) * 0.68, 2.2, 4]} />
            <meshStandardMaterial color={place.roofColor} roughness={0.6} />
          </mesh>
          <mesh position={[0, 1.6, 0]}>
            <coneGeometry args={[1.2, 1.8, 4]} />
            <meshStandardMaterial color="#F59E0B" roughness={0.3} metalness={0.6} />
          </mesh>
        </group>
      ) : place.category === 'academic' ? (
        /* Classic Academic Peaked Gable Roof */
        <group position={[0, height + 1.1, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[2.0, 2.0, width + 0.8, 3]} />
            <meshStandardMaterial color={place.roofColor} roughness={0.65} />
          </mesh>
        </group>
      ) : (
        /* Modern / Diorama Hip Roof Cap */
        <RoundedBox
          args={[width + 0.9, 1.35, depth + 0.9]}
          position={[0, height + 0.75, 0]}
          radius={0.45}
          smoothness={3}
        >
          <meshStandardMaterial
            color={place.roofColor}
            roughness={0.6}
          />
        </RoundedBox>
      )}

      {/* Front Entrance Portal & Striped Awning */}
      <group position={[0, 0, halfD + 0.05]}>
        {/* Entrance Steps */}
        <RoundedBox args={[3.4, 0.32, 1.2]} position={[0, 0.16, 0.5]} radius={0.08} smoothness={2}>
          <meshStandardMaterial color="#2E1D3A" roughness={0.85} />
        </RoundedBox>

        {/* Double Entrance Doorways with Glass, Transom & Kickplate */}
        <RoundedBox args={[2.6, 3.2, 0.22]} position={[0, 1.7, 0]} radius={0.16} smoothness={2}>
          <meshStandardMaterial color="#2E1D3A" roughness={0.6} />
        </RoundedBox>
        {/* Door Glass Panels */}
        <mesh position={[-0.6, 1.8, 0.12]}>
          <planeGeometry args={[0.85, 2.1]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.3} metalness={0.1} />
        </mesh>
        <mesh position={[0.6, 1.8, 0.12]}>
          <planeGeometry args={[0.85, 2.1]} />
          <meshStandardMaterial color="#38BDF8" roughness={0.3} metalness={0.1} />
        </mesh>
        {/* Brass Door Kickplate */}
        <mesh position={[0, 0.35, 0.12]}>
          <planeGeometry args={[2.3, 0.45]} />
          <meshStandardMaterial color="#F59E0B" roughness={0.4} metalness={0.7} />
        </mesh>

        {/* Flanking Entrance Planter Pots with Green Puffs */}
        {[-2.0, 2.0].map((px, pi) => (
          <group key={`planter-${pi}`} position={[px, 0.35, 0.45]}>
            <mesh>
              <cylinderGeometry args={[0.38, 0.28, 0.7, 10]} />
              <meshStandardMaterial color="#C2410C" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.5, 0]}>
              <sphereGeometry args={[0.42, 10, 10]} />
              <meshStandardMaterial color="#2D6A4F" roughness={0.75} />
            </mesh>
          </group>
        ))}

        {/* Wide Striped Awning Canopy for Front Entrances */}
        <group position={[0, 3.5, 0.7]} rotation={[0.22, 0, 0]}>
          <RoundedBox args={[3.8, 0.38, 1.5]} radius={0.1} smoothness={2}>
            <meshStandardMaterial color={place.roofColor} roughness={0.55} />
          </RoundedBox>
          {[-1.3, -0.65, 0, 0.65, 1.3].map((ax, ai) => (
            <mesh key={`awn-str-${ai}`} position={[ax, 0.02, 0]}>
              <boxGeometry args={[0.32, 0.4, 1.52]} />
              <meshBasicMaterial color="#FFFFFF" />
            </mesh>
          ))}
        </group>

        {/* Front Architectural Windows (Multi-Pane Grid with Warm Glow) */}
        {/* Upper Floor Windows */}
        {[-width * 0.35, 0, width * 0.35].map((wx, i) => (
          <group key={`win-u-${i}`} position={[wx, height * 0.72, 0.02]}>
            <mesh>
              <planeGeometry args={[1.5, 1.8]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F59E0B"
                emissiveIntensity={0.7}
                roughness={0.4}
              />
            </mesh>
            {/* Window divider cross */}
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[0.08, 1.8]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[1.5, 0.08]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
          </group>
        ))}

        {/* Ground Floor Flanking Windows */}
        {[-width * 0.35, width * 0.35].map((wx, i) => (
          <group key={`win-g-${i}`} position={[wx, height * 0.32, 0.02]}>
            <mesh>
              <planeGeometry args={[1.5, 1.6]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F59E0B"
                emissiveIntensity={0.7}
                roughness={0.4}
              />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[0.08, 1.6]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
            <mesh position={[0, 0, 0.01]}>
              <planeGeometry args={[1.5, 0.08]} />
              <meshBasicMaterial color="#1E162A" />
            </mesh>
          </group>
        ))}
      </group>

      {/* Side Windows with Warm Glow */}
      {[-halfW - 0.02, halfW + 0.02].map((sx, sideIdx) => (
        <group
          key={`side-${sideIdx}`}
          position={[sx, height * 0.55, 0]}
          rotation={[0, sideIdx === 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
        >
          {[-halfD * 0.45, halfD * 0.45].map((wz, wi) => (
            <mesh key={`swin-${wi}`} position={[wz, 0, 0]}>
              <planeGeometry args={[1.5, 1.8]} />
              <meshStandardMaterial
                color="#FEF08A"
                emissive="#F59E0B"
                emissiveIntensity={0.65}
                roughness={0.4}
              />
            </mesh>
          ))}
        </group>
      ))}

      {/* Rooftop Brick Chimney on Canteen / Cafeteria block */}
      {place.id === 'CAN' && (
        <group position={[width * 0.28, height + 1.2, -depth * 0.2]}>
          <mesh>
            <boxGeometry args={[1.1, 2.2, 1.1]} />
            <meshStandardMaterial color="#B45309" roughness={0.8} />
          </mesh>
          <mesh position={[0, 1.15, 0]}>
            <boxGeometry args={[1.3, 0.15, 1.3]} />
            <meshStandardMaterial color="#78350F" roughness={0.8} />
          </mesh>
        </group>
      )}

      <HeroLandmarkProp
        type={place.landmarkType}
        roofY={height + 1.65}
        isSelected={isSelected}
      />
    </group>
  );
};

export const CampusWorldCanvas: React.FC = () => {
  const [dpr, setDpr] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(1.25, window.devicePixelRatio || 1) : 1
  );

  const uiMode = useCampusStore((s) => s.uiMode);
  const profile = useCampusStore((s) => s.profile);
  const currentBlockId = useCampusStore((s) => s.currentBlockId);
  const selectedPlaceId = useCampusStore((s) => s.selectedPlaceId);
  const activeRoute = useCampusStore((s) => s.activeRoute);
  const demoSpeed = useCampusStore((s) => s.demoSpeed);
  const events = useCampusStore((s) => s.events);
  const selectDestination = useCampusStore((s) => s.selectDestination);
  const openEventDetail = useCampusStore((s) => s.openEventDetail);
  const webglLost = useCampusStore((s) => s.webglLost);
  const setWebglLost = useCampusStore((s) => s.setWebglLost);

  // Soft Stylized Mint Pasture Texture (DESIGN.md #CDEBC5 ground spec)
  const gridFloorTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#CDEBC5'; // Soft mint diorama grass
    ctx.fillRect(0, 0, 64, 64);
    // Subtle organic grass tone stipples (no harsh grid lines)
    ctx.fillStyle = '#C2E4B8';
    ctx.fillRect(12, 14, 3, 2);
    ctx.fillRect(44, 48, 2, 3);
    ctx.fillStyle = '#D6F2CF';
    ctx.fillRect(28, 38, 2, 2);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(30, 45);
    return tex;
  }, []);

  const visibleSignposts = useMemo(
    () => selectTopThreeSignposts(currentBlockId, selectedPlaceId),
    [currentBlockId, selectedPlaceId]
  );

  const featuredLiveEvent = useMemo(
    () => events.find((e) => e.isLiveNow) ?? events[0],
    [events]
  );
  const featuredEventPlace = featuredLiveEvent
    ? PLACES_BY_ID[featuredLiveEvent.placeId]
    : null;

  const isStyleStudio = uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet';

  if (webglLost) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#EEF0FF] p-6">
        <div className="max-w-sm rounded-3xl bg-[#FFFDF9] p-6 text-center shadow-pill border border-[#1D2440]/10">
          <h2 className="font-display text-xl font-bold text-[#1D2440]">
            3D Campus View Paused
          </h2>
          <p className="mt-2 text-sm text-[#525B7A]">
            Your browser paused the 3D diorama while switching tabs. Tap below to restore it.
          </p>
          <button
            type="button"
            onClick={() => setWebglLost(false)}
            className="mt-4 w-full rounded-full bg-[#5A4FE8] py-3 font-display font-semibold text-white shadow-cta"
          >
            Restore 3D View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 h-[100dvh] w-screen overflow-hidden"
      style={{
        background: isStyleStudio
          ? 'linear-gradient(180deg, #EEF0FF 0%, #E8EEFF 55%, #FFF4EC 100%)'
          : 'linear-gradient(180deg, #DCE6FF 0%, #EEF2FF 45%, #FFF4EC 100%)',
      }}
    >
      <Canvas
        dpr={dpr}
        shadows={false}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [18, 16, 20], fov: 34, near: 0.5, far: 450 }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setWebglLost(true);
          });
          canvas.addEventListener('webglcontextrestored', () => {
            setWebglLost(false);
          });
        }}
      >
        <PerformanceMonitor
          onDecline={() => setDpr(1.0)}
          onIncline={() => setDpr(Math.min(1.25, window.devicePixelRatio || 1.0))}
        />

        {/* Soft Pastel Horizon Fog: Seamlessly blends the world into the sky gradient */}
        <fog attach="fog" args={[isStyleStudio ? '#EEF0FF' : '#FFF4EC', 120, 420]} />

        {/* Crisp Sunny Daytime Lighting (Optimized for 60 FPS without heavy shadow-map passes) */}
        <ambientLight intensity={0.7} color="#FFFDF7" />
        <hemisphereLight args={['#EEF0FF', '#CDEBC5', 0.85]} />

        {/* Bright Warm Sunlight */}
        <directionalLight position={[75, 110, 65]} intensity={1.35} color="#FFFDF5" />

        {/* Soft Sky Blue Secondary Fill */}
        <directionalLight position={[-65, 75, -55]} intensity={0.4} color="#E0EDFF" />

        {/* "CHOOSE YOUR STYLE" 3D Pedestal Stage (Active in onboarding-avatar & onboarding-pet) */}
        <ChooseYourStylePedestal visible={isStyleStudio} />

        {/* Campus World Diorama Island */}
        <group visible={!isStyleStudio && uiMode !== 'auth'}>
          {/* Layered Floating Tabletop Diorama Base (Mint Pasture + Rich Earth Strata Plinth) */}
          <group position={[0, -2.4, 0]}>
            {/* Top Mint Turf Terrace with Rounded Bevel Edge */}
            <RoundedBox args={[230, 2.8, 330]} position={[0, 1.2, 0]} radius={2.4} smoothness={3}>
              <meshStandardMaterial
                color="#CDEBC5"
                map={gridFloorTexture}
                roughness={0.92}
              />
            </RoundedBox>
            {/* Rich Earth Clay Middle Strata */}
            <RoundedBox args={[236, 3.2, 336]} position={[0, -1.2, 0]} radius={3.2} smoothness={3}>
              <meshStandardMaterial color="#9C7350" roughness={0.88} />
            </RoundedBox>
            {/* Dark Diorama Walnut Display Pedestal Base */}
            <RoundedBox args={[242, 2.5, 342]} position={[0, -3.8, 0]} radius={4.0} smoothness={2}>
              <meshStandardMaterial color="#241B18" roughness={0.9} />
            </RoundedBox>
          </group>

          {/* Falling Leaves & Dynamic Walking Leaf Trails */}
          <LeafParticlesAndTrails />

          {/* Trailmakers / Bruno Simon Scenic Elements (Turquoise River, Island, Lantern, TV, Curbs, Confetti) */}
          <BrunoSimonScenicElements />

          {/* Colorful Winding Topographic Trail Ribbons */}
          <WoodlandContourRibbons />

          {/* Obstacle-Free Walkways with Raised Stone Curbs & Front-Door Courtyards */}
          <CampusWalkwayMesh />

          {/* Multi-Puff Cherry-Blossom Trees & Campus Street Lamps */}
          <InstancedTrees />

          {/* Animated Campus Life (Circling Birds, Canteen Steam, Friendly Student NPCs) */}
          <CampusLivingDetails />

          {/* 3D Sculpted 4-Bean Paw-Print Trail */}
          <InstancedPawTrail
            pawTrailPoints={activeRoute?.pawTrailPoints ?? []}
            visible={Boolean(activeRoute && (uiMode === 'walk' || selectedPlaceId))}
          />

          {/* All 25 Stylized Architectural Campus Buildings */}
          {CAMPUS_PLACES.map((place) => (
            <CampusBuilding
              key={place.id}
              place={place}
              isSelected={selectedPlaceId === place.id}
              isCurrent={currentBlockId === place.id}
              onSelect={selectDestination}
            />
          ))}
        </group>

        {/* Maximum 3 Spatial-Culled Signpost Pills */}
        {uiMode !== 'auth' &&
          !isStyleStudio &&
          visibleSignposts.map((place) => {
            const isSelected = selectedPlaceId === place.id;
            return (
              <Html
                key={`signpost-${place.id}`}
                position={[
                  place.visualPos.x,
                  place.footprintSize.height + (place.landmarkType !== 'none' ? 7.0 : 3.8),
                  place.visualPos.z,
                ]}
                center
                zIndexRange={[10, 0]}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    selectDestination(place.id);
                  }}
                  aria-label={`Inspect ${place.name}`}
                  className={`group flex min-h-[38px] items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 font-display text-xs font-semibold transition-transform active:scale-95 ${
                    isSelected
                      ? 'bg-[#222B1D] text-white shadow-cta scale-105'
                      : 'bg-[#FFFDF9] text-[#1D2440] shadow-pill border border-[#1D2440]/12 hover:scale-105'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#1D2440]/20"
                    style={{ backgroundColor: place.roofColor }}
                  />
                  <span>{place.shortLabel}</span>
                </button>
              </Html>
            );
          })}

        {/* Single Featured Live Event Pin in 3D World */}
        {uiMode === 'explore' && featuredEventPlace && featuredLiveEvent && (
          <Html
            position={[
              featuredEventPlace.visualPos.x + 4,
              featuredEventPlace.footprintSize.height + 6.2,
              featuredEventPlace.visualPos.z - 2,
            ]}
            center
            zIndexRange={[12, 0]}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openEventDetail(featuredLiveEvent);
              }}
              aria-label={`Live event: ${featuredLiveEvent.title}`}
              className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#C8234B] px-3 py-1 font-display text-xs font-semibold text-white shadow-pill transition-transform hover:scale-105 active:scale-95"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Live: {featuredLiveEvent.title}</span>
            </button>
          </Html>
        )}

        {/* Customizable 3D Athletic Human Character & Pet Companion */}
        <Suspense fallback={null}>
          <ClayCharacter profile={profile} uiMode={uiMode} />
        </Suspense>
        <ClayPet
          species={profile.petSpecies}
          uiMode={uiMode}
          demoSpeed={demoSpeed}
          pawTrailPoints={activeRoute?.pawTrailPoints ?? []}
        />

        {/* Camera & Walk Simulation Controller */}
        <WorldSimulationAndCamera />
      </Canvas>
    </div>
  );
};
