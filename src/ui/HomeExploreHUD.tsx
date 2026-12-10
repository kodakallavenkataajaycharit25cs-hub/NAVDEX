import { Award, ChevronDown, ChevronRight, Search } from 'lucide-react';
import { motion } from 'motion/react';
import React from 'react';
import { PLACES_BY_ID } from '../data/campusPlaces';
import { TOTAL_PASSPORT_STAMPS } from '../store/passport';
import { useCampusStore } from '../store/useCampusStore';

/**
 * Clean Unified Home Explore HUD:
 * - Single compact Soft Diorama "Where I Am -> Where To Go" card (zero clutter)
 * - Lifted clear above the Netlify bottom-right badge on mobile
 */
export const HomeExploreHUD: React.FC = () => {
  const uiMode = useCampusStore((s) => s.uiMode);
  const activeSheet = useCampusStore((s) => s.activeSheet);
  const currentBlockId = useCampusStore((s) => s.currentBlockId);
  const clusterCandidates = useCampusStore((s) => s.clusterCandidates);
  const demoMode = useCampusStore((s) => s.demoMode);
  const passport = useCampusStore((s) => s.passport);
  const setActiveSheet = useCampusStore((s) => s.setActiveSheet);
  const setCurrentBlock = useCampusStore((s) => s.setCurrentBlock);

  if (uiMode !== 'explore' || activeSheet !== 'none') {
    return null;
  }

  const currentPlace = PLACES_BY_ID[currentBlockId] ?? PLACES_BY_ID['GATE'];
  const stampCount = Object.keys(passport.discovered).length;

  return (
    <motion.div
      initial={{ y: 36, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 36, opacity: 0 }}
      transition={{ type: 'spring', damping: 24, stiffness: 320 }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-20 mx-auto flex w-full max-w-[430px] flex-col justify-end px-3 sm:px-4 pb-[max(3.75rem,calc(3.5rem+env(safe-area-inset-bottom,0px)))] md:pb-4 pt-2"
    >
      {/* Single Unified From -> To Navigation Card */}
      <div className="pointer-events-auto overflow-hidden rounded-[24px] bg-[#FFFDF9] border border-[#1D2440]/10 shadow-sheet">
        {/* Row 1: Current Location ("Where I Am") */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[#1D2440]/[0.07]">
          <button
            type="button"
            onClick={() => setActiveSheet('location-picker')}
            aria-label={`Current location: ${currentPlace.name}. Tap to change starting block`}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                demoMode ? 'bg-[#F59E0B]' : 'bg-[#16A34A]'
              }`}
              title={demoMode ? 'Manual / Demo Location' : 'Live GPS Active'}
            />
            <span className="shrink-0 text-xs font-medium text-[#5B6384]">
              {demoMode ? 'At' : 'Near'}
            </span>
            <span className="truncate font-display text-sm font-semibold text-[#1D2440]">
              {currentPlace.shortLabel}
            </span>
          </button>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveSheet('passport')}
              aria-label={`Open Campus Passport: ${stampCount} of ${TOTAL_PASSPORT_STAMPS} blocks discovered`}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#F7F4EC] px-2.5 py-1 text-xs font-bold text-[#1D2440] hover:bg-[#F2F1FE] hover:text-[#5A4FE8] transition-colors tabular-nums"
            >
              <Award className="h-3.5 w-3.5 text-[#5A4FE8]" />
              <span>
                {stampCount}/{TOTAL_PASSPORT_STAMPS}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSheet('location-picker')}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full bg-[#F2F1FE] px-2.5 py-1 text-xs font-bold text-[#5A4FE8] hover:bg-[#E4E1FD] transition-colors"
            >
              <span>Change</span>
              <ChevronDown className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Inline Dense Cluster Disambiguation Pills (only when inside <15m cluster) */}
        {clusterCandidates.length >= 2 && (
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-[#1D2440]/[0.07] px-3.5 py-1.5">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[#5B6384]">
              Nearby:
            </span>
            {clusterCandidates.map((id) => {
              const p = PLACES_BY_ID[id];
              if (!p) return null;
              const active = id === currentBlockId;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCurrentBlock(id, 'manual')}
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#5A4FE8] text-white'
                      : 'bg-[#F7F4EC] text-[#1D2440] hover:bg-[#F2F1FE]'
                  }`}
                >
                  {p.shortLabel}
                </button>
              );
            })}
          </div>
        )}

        {/* Row 2: Destination Search ("Where To Go") */}
        <motion.button
          whileTap={{ scale: 0.99 }}
          type="button"
          onClick={() => setActiveSheet('search')}
          aria-label="Search campus blocks, canteens, or labs"
          className="flex min-h-[56px] w-full items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#F7F4EC]/50 transition-colors"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F2F1FE] text-[#5A4FE8]">
            <Search className="h-4 w-4 stroke-[2.2]" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-[15px] font-semibold text-[#1D2440]">
              Where to on campus?
            </div>
            <div className="truncate text-xs text-[#5B6384]">
              CSE, IT Block, Library, Canteen, Main Gate…
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-[#5A4FE8]" />
        </motion.button>
      </div>
    </motion.div>
  );
};
