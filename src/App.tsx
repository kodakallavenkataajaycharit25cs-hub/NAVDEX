import { Menu, Sparkles } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { LiveGpsControl } from './ui/LiveGpsControl';
import { PixelCampusWorld } from './pixel/PixelCampusWorld';
import { PixelCustomizationStudio } from './pixel/PixelCustomizationStudio';
import { useCampusStore } from './store/useCampusStore';
import { AuthAndOnboardingModal } from './ui/AuthAndOnboardingModal';
import { BottomSheets } from './ui/BottomSheets';
import { HomeExploreHUD } from './ui/HomeExploreHUD';
import { StampToast } from './ui/StampToast';
import { WalkAndArrivalHUD } from './ui/WalkAndArrivalHUD';

export const App: React.FC = () => {
  const announcement = useCampusStore((s) => s.announcement);
  const uiMode = useCampusStore((s) => s.uiMode);
  const activeSheet = useCampusStore((s) => s.activeSheet);
  const setUIMode = useCampusStore((s) => s.setUIMode);
  const setActiveSheet = useCampusStore((s) => s.setActiveSheet);

  const [pixelStudioOpen, setPixelStudioOpen] = useState(false);

  // Case 001: Open 2D PixelCustomizationStudio for avatar/pet onboarding
  useEffect(() => {
    if (uiMode === 'onboarding-avatar' || uiMode === 'onboarding-pet') {
      setPixelStudioOpen(true);
    }
  }, [uiMode]);

  const showTopChrome =
    activeSheet === 'none' && ['explore', 'walk', 'arrived'].includes(uiMode);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden select-none bg-[#2B7A3B]">
      {/* Visually-Hidden Screen Reader Announcer */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {/* 2D Campus World Renderer */}
      <PixelCampusWorld onOpenStudio={() => setPixelStudioOpen(true)} />

      {/* Clean Single-Row Top Bar (Live GPS left · Avatar Studio & Menu orbs right — zero 3D toggle) */}
      <header className="pointer-events-none fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] inset-x-0 z-30 mx-auto flex w-full max-w-[430px] items-center justify-between gap-2 px-3 sm:px-4">
        <LiveGpsControl />
        {showTopChrome && (
          <div className="pointer-events-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setPixelStudioOpen(true)}
              title="Character & Pet Studio"
              aria-label="Open Character & Pet Studio"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#5A4FE8] text-white shadow-pill hover:bg-[#483DD4] active:scale-95 transition-transform"
            >
              <Sparkles className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('menu')}
              title="Open campus menu"
              aria-label="Open campus menu"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#FFFDF9] text-[#1D2440] border border-[#1D2440]/10 shadow-pill hover:text-[#5A4FE8] active:scale-95 transition-transform"
            >
              <Menu className="h-5 w-5 stroke-[2.2]" />
            </button>
          </div>
        )}
      </header>

      {/* Centered 430px Max-Width Soft Diorama HUD & Sheet Layers */}
      <StampToast />
      <HomeExploreHUD />
      <WalkAndArrivalHUD />
      <BottomSheets />
      {/* Case 001: 2D PixelCustomizationStudio exclusively owns avatar/pet customization */}
      <AuthAndOnboardingModal suppressStudio />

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
