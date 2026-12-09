import { Box, Map as MapIcon } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { LiveGpsControl } from './ui/LiveGpsControl';
import { PixelCampusWorld } from './pixel/PixelCampusWorld';
import { PixelCustomizationStudio } from './pixel/PixelCustomizationStudio';
import { useCampusStore } from './store/useCampusStore';
import { AuthAndOnboardingModal } from './ui/AuthAndOnboardingModal';
import { BottomSheets } from './ui/BottomSheets';
import { HomeExploreHUD } from './ui/HomeExploreHUD';
import { WalkAndArrivalHUD } from './ui/WalkAndArrivalHUD';
import { CampusWorldCanvas } from './world/CampusWorldCanvas';

export const App: React.FC = () => {
  const announcement = useCampusStore((s) => s.announcement);
  const uiMode = useCampusStore((s) => s.uiMode);
  const setUIMode = useCampusStore((s) => s.setUIMode);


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
        <LiveGpsControl />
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
