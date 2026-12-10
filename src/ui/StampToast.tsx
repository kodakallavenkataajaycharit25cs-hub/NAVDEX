import { Award, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect } from 'react';
import { TOTAL_PASSPORT_STAMPS } from '../store/passport';
import { useCampusStore } from '../store/useCampusStore';

/**
 * Non-intrusive Soft Diorama celebration toast whenever a new Campus Passport stamp is unlocked.
 * Tapping opens the Campus Passport sheet; auto-dismisses after 3.8s.
 */
export const StampToast: React.FC = () => {
  const toast = useCampusStore((s) => s.recentStampToast);
  const dismissStampToast = useCampusStore((s) => s.dismissStampToast);
  const setActiveSheet = useCampusStore((s) => s.setActiveSheet);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      dismissStampToast();
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [toast, dismissStampToast]);

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.timestamp}
          initial={{ y: -24, opacity: 0, scale: 0.96 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -20, opacity: 0, scale: 0.96 }}
          transition={{ type: 'spring', damping: 22, stiffness: 320 }}
          className="pointer-events-none fixed inset-x-0 top-[calc(4.25rem+env(safe-area-inset-top,0px))] z-30 mx-auto flex w-full max-w-[360px] justify-center px-3"
        >
          <button
            type="button"
            onClick={() => {
              dismissStampToast();
              setActiveSheet('passport');
            }}
            className="pointer-events-auto flex w-full items-center gap-3 rounded-full bg-[#FFFDF9] px-3.5 py-2 text-left border border-[#5A4FE8]/25 shadow-sheet active:scale-[0.98] transition-transform"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#5A4FE8] text-white">
              <Award className="h-4 w-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-xs font-semibold text-[#5A4FE8]">
                New Stamp Unlocked · +{toast.xpGained} XP
              </div>
              <div className="truncate font-display text-sm font-bold text-[#1D2440]">
                {toast.buildingName}{' '}
                <span className="font-sans text-xs font-semibold text-[#5B6384] tabular-nums">
                  ({toast.totalDiscovered}/{TOTAL_PASSPORT_STAMPS})
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-[#5A4FE8]" />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
