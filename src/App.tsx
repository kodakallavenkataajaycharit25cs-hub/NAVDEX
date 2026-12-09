import { Box, Compass, Map as MapIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  evaluateCampusLocation,
  isWithinCampusGeofence,
  smoothWorldPosition,
} from './location/locationEngine';
import { gpsToWorld, WorldXZ } from './navigation/projection';
import { PixelCampusWorld } from './pixel/PixelCampusWorld';
import { PixelCustomizationStudio } from './pixel/PixelCustomizationStudio';
import { useCampusStore } from './store/useCampusStore';
import { AuthAndOnboardingModal } from './ui/AuthAndOnboardingModal';
import { BottomSheets } from './ui/BottomSheets';
import { HomeExploreHUD } from './ui/HomeExploreHUD';
import { WalkAndArrivalHUD } from './ui/WalkAndArrivalHUD';
import { CampusWorldCanvas } from './world/CampusWorldCanvas';

export const App: React.FC = () => {
  const demoMode = useCampusStore((s) => s.demoMode);
  const announcement = useCampusStore((s) => s.announcement);
  const setCurrentBlock = useCampusStore((s) => s.setCurrentBlock);
  const setDemoMode = useCampusStore((s) => s.setDemoMode);
  const uiMode = useCampusStore((s) => s.uiMode);
  const setUIMode = useCampusStore((s) => s.setUIMode);

  const smoothedGpsRef = useRef<WorldXZ | null>(null);

  // View Mode: 'pixel' (final 2D world & character designs) vs '3d' (3D clay diorama)
  const [worldView, setWorldView] = useState<'pixel' | '3d'>('pixel');
  const [pixelStudioOpen, setPixelStudioOpen] = useState(false);

  // Case 001: Open 2D PixelCustomizationStudio for avatar/pet onboarding in 2D mode, and close it when switching to 3D
  useEffect(() => {
    if (worldView === 'pixel' && (uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet')) {
      setPixelStudioOpen(true);
    } else if (worldView === '3d') {
      setPixelStudioOpen(false);
    }
  }, [uiMode, worldView]);

  // Unified Geolocation Watcher when Live GPS Mode is toggled on (4s timeout + 320m geofence)
  useEffect(() => {
    if (demoMode || typeof navigator === 'undefined' || !navigator.geolocation) {
      return;
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const coord = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        if (!isWithinCampusGeofence(coord)) {
          setDemoMode(true);
          setCurrentBlock('GATE', 'manual');
          return;
        }
        const rawWorld = gpsToWorld(coord);
        const smoothed = smoothWorldPosition(smoothedGpsRef.current, rawWorld, 0.35);
        smoothedGpsRef.current = smoothed;
        const snap = evaluateCampusLocation(smoothed);
        setCurrentBlock(snap.nearestBlockId, 'gps');
      },
      () => {
        setDemoMode(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 4000,
        maximumAge: 2000,
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [demoMode, setCurrentBlock, setDemoMode]);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden select-none bg-[#2B7A3B]">
      {/* Visually-Hidden Screen Reader Announcer */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* Campus World Renderers: 2D Pixel World (Final World & Character Designs) vs 3D Clay Diorama */}
      {worldView === 'pixel' ? (
        <PixelCampusWorld onOpenStudio={() => setPixelStudioOpen(true)} />
      ) : (
        <CampusWorldCanvas />
      )}

      {/* Top Floating View Mode Switcher (Soft Diorama flat surfaces, zero blur, zero emoji, safe-area aware) */}
      <header className="pointer-events-none fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] inset-x-0 z-30 mx-auto flex w-full max-w-[430px] items-center justify-between gap-2 px-3 sm:px-4">
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-full bg-[#FFFDF9] px-2.5 sm:px-3 py-1.5 border border-[#1D2440]/10 shadow-pill">
          <Compass className="h-4 w-4 shrink-0 text-[#5A4FE8]" />
          <span className="whitespace-nowrap font-display text-xs font-semibold text-[#1D2440] tracking-wide">
            CAMPUS WORLD
          </span>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center rounded-full bg-[#FFFDF9] p-1 border border-[#1D2440]/10 shadow-pill">
          <button
            type="button"
            onClick={() => setWorldView('pixel')}
            className={`flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
              worldView === 'pixel'
                ? 'bg-[#5A4FE8] text-white'
                : 'text-[#5B6384] hover:text-[#1D2440]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5 shrink-0" />
            <span>2D World</span>
          </button>
          <button
            type="button"
            onClick={() => setWorldView('3d')}
            className={`flex min-h-[32px] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold transition-colors ${
              worldView === '3d'
                ? 'bg-[#5A4FE8] text-white'
                : 'text-[#5B6384] hover:text-[#1D2440]'
            }`}
          >
            <Box className="h-3.5 w-3.5 shrink-0" />
            <span>3D Clay</span>
          </button>
        </div>
      </header>

      {/* Centered 430px Max-Width Soft Diorama HUD & Sheet Layers */}
      <HomeExploreHUD />
      <WalkAndArrivalHUD />
      <BottomSheets />
      {/* Case 001: Suppress 3D avatar/pet studio stages while 2D PixelCustomizationStudio owns them */}
      <AuthAndOnboardingModal suppressStudio={worldView === 'pixel'} />

      {/* 2D Pixel Character & Pet Customization Studio */}
      <PixelCustomizationStudio
        isOpen={pixelStudioOpen}
        onClose={() => {
          setPixelStudioOpen(false);
          if (uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet') {
            setUIMode('explore');
          }
        }}
      />
    </main>
  );
};

export default App;
