import { accountRequest } from '../store/account';
import {
  getPassportBadges,
  getPassportLevel,
  PassportBadge,
  TOTAL_PASSPORT_STAMPS,
} from '../store/passport';
import { DEFAULT_PROFILE } from '../store/storage';
import Fuse from 'fuse.js';
import {
  Award,
  Calendar,
  Check,
  ChevronRight,
  Coffee,
  Compass,
  Cpu,
  Footprints,
  LogOut,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import React, { useEffect, useMemo, useState } from 'react';
import { CAMPUS_PLACES, PlaceCategory, PLACES_BY_ID } from '../data/campusPlaces';
import { PIXEL_BUILDINGS } from '../pixel/pixelTilemap';
import { useCampusStore } from '../store/useCampusStore';

const BADGE_ICON_MAP: Record<PassportBadge['icon'], React.ComponentType<{ className?: string }>> = {
  footprints: Footprints,
  cpu: Cpu,
  coffee: Coffee,
  trophy: Trophy,
  compass: Compass,
  award: Award,
};

const CATEGORY_FILTERS: Array<{ id: 'all' | PlaceCategory; label: string; color: string }> = [
  { id: 'all', label: 'All (25)', color: '#5A4FE8' },
  { id: 'engineering', label: 'Engineering', color: '#BFE0FF' },
  { id: 'academic', label: 'Academic & Halls', color: '#C9BFFF' },
  { id: 'food', label: 'Canteens', color: '#FFE59A' },
  { id: 'admin', label: 'Gate & Admin', color: '#FFC9B0' },
];

/**
 * All Soft Diorama Bottom Sheets (Search, Destination Card, 5-Item Menu, Events,
 * Location Picker, and Settings).
 * Enforces Pass 4 Anti-Slop Rules:
 * - Flat proximity-grouped list rows with `1px solid rgba(29,36,64,0.07)` dividers (zero nested cards)
 * - Permanent visible form labels 4px above inputs
 * - Zero emoji icons (100% Lucide 2px stroke icons)
 */
export const BottomSheets: React.FC = () => {
  const activeSheet = useCampusStore((s) => s.activeSheet);
  const setActiveSheet = useCampusStore((s) => s.setActiveSheet);
  const currentBlockId = useCampusStore((s) => s.currentBlockId);
  const selectedPlaceId = useCampusStore((s) => s.selectedPlaceId);
  const activeRoute = useCampusStore((s) => s.activeRoute);
  const events = useCampusStore((s) => s.events);
  const demoMode = useCampusStore((s) => s.demoMode);
  const profile = useCampusStore((s) => s.profile);
  const passport = useCampusStore((s) => s.passport);

  const selectDestination = useCampusStore((s) => s.selectDestination);
  const requestPixelDestination = useCampusStore((s) => s.requestPixelDestination);
  const resetPassport = useCampusStore((s) => s.resetPassport);
  const startWalk = useCampusStore((s) => s.startWalk);
  const setCurrentBlock = useCampusStore((s) => s.setCurrentBlock);
  const setDemoMode = useCampusStore((s) => s.setDemoMode);
  const setUIMode = useCampusStore((s) => s.setUIMode);
  const replayOnboarding = useCampusStore((s) => s.replayOnboarding);

  const accountName = useCampusStore(s => s.accountName);
  const [accountError, setAccountError] = useState('');
  const [signingOut, setSigningOut] = useState(false);
  async function openAccount() {
    setAccountError('');
    if (accountName) {
      setSigningOut(true);
      try {
        await accountRequest('logout');
        useCampusStore.getState().updateProfile(DEFAULT_PROFILE);
        useCampusStore.getState().setDemoMode(true);
        window.location.reload();
      } catch {
        setAccountError('Could not sign out. Check your connection and try again.');
        setSigningOut(false);
      }
    } else {
      replayOnboarding();
    }
  }

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | PlaceCategory>('all');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeSheet !== 'none') {
        setActiveSheet('none');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSheet, setActiveSheet]);

  const fuse = useMemo(
    () =>
      new Fuse(CAMPUS_PLACES, {
        keys: ['name', 'shortLabel', 'id', 'aliases', 'categoryLabel', 'description'],
        threshold: 0.34,
      }),
    []
  );

  const filteredPlaces = useMemo(() => {
    const base =
      query.trim().length > 0
        ? fuse.search(query.trim()).map((r) => r.item)
        : CAMPUS_PLACES;
    if (categoryFilter === 'all') return base;
    return base.filter((p) => p.category === categoryFilter);
  }, [fuse, query, categoryFilter]);

  const selectedPlace = selectedPlaceId ? PLACES_BY_ID[selectedPlaceId] : null;
  const currentPlace = PLACES_BY_ID[currentBlockId] ?? PLACES_BY_ID['GATE'];
  const matchingEvents = selectedPlace
    ? events.filter((e) => e.placeId === selectedPlace.id)
    : [];
  const passportLevel = getPassportLevel(passport.xp);
  const passportBadges = getPassportBadges(passport);
  const discoveredCount = Object.keys(passport.discovered).length;

  return (
    <AnimatePresence>
      {activeSheet !== 'none' && (
        <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-end">
          {/* Subtle scrim for modal sheets (non-blurred per Section 6.2) */}
          {activeSheet !== 'destination' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setActiveSheet('none')}
              className="pointer-events-auto fixed inset-0 bg-[#1D2440]/20"
            />
          )}

          <motion.div
            initial={{ y: '100%', opacity: 0.5 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            role="dialog"
            aria-modal="true"
            aria-label={`Campus ${activeSheet} sheet`}
            style={{ overscrollBehavior: 'contain' }}
            className="pointer-events-auto relative z-10 mx-auto w-full max-w-[430px] max-h-[82dvh] overflow-y-auto rounded-t-[28px] bg-[#FFFDF9] px-5 pb-[max(3.75rem,calc(3.5rem+env(safe-area-inset-bottom,0px)))] md:pb-6 pt-3.5 shadow-sheet border-t border-[#1D2440]/10"
          >
            {/* Drag Handle Pill */}
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#1D2440]/15" />

        {/* 1. DESTINATION FLY-TO CARD */}
        {activeSheet === 'destination' && selectedPlace && (
          <div>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F1EA] px-2.5 py-0.5 text-xs font-semibold text-[#525B7A]">
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-[#1D2440]/15"
                    style={{ backgroundColor: selectedPlace.roofColor }}
                  />
                  <span>{selectedPlace.categoryLabel}</span>
                </div>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-[#1D2440]">
                  {selectedPlace.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close destination card"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A] hover:text-[#1D2440]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-1 text-sm text-[#525B7A]">{selectedPlace.description}</p>

            {/* Route distance & walking time summary */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDE9FE] px-3 py-1 text-xs font-bold text-[#5A4FE8]">
                <Navigation className="h-3.5 w-3.5" />
                {activeRoute?.totalDistanceM ?? 0} m from {currentPlace.shortLabel}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F1EA] px-3 py-1 text-xs font-semibold text-[#1D2440]">
                <Footprints className="h-3.5 w-3.5 text-[#5A4FE8]" />
                ~{activeRoute?.estimatedMinutes ?? 1} min walk ({activeRoute?.estimatedSteps ?? 15}{' '}
                steps)
              </span>
            </div>

            {/* Event happening at this block (if any) */}
            {matchingEvents.length > 0 && (
              <div className="mt-3 border-t border-[#1D2440]/[0.07] pt-3">
                {matchingEvents.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-2.5">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#FF7E6B]" />
                    <div>
                      <div className="font-display text-xs font-bold text-[#1D2440]">
                        {ev.title}{' '}
                        <span className="text-[#525B7A] font-normal">· {ev.timeLabel}</span>
                      </div>
                      <div className="text-xs text-[#525B7A]">{ev.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Primary Action: Let's Go */}
            <div className="mt-4 flex items-center gap-2.5">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                type="button"
                onClick={() => startWalk(selectedPlace.id)}
                className="flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-[#5A4FE8] px-6 py-3 font-display text-base font-semibold text-white shadow-cta"
              >
                <Navigation className="h-4 w-4" />
                <span>
                  {selectedPlace.id === currentBlockId
                    ? "You're Here — Celebrate!"
                    : `Let's Go with ${profile.petName}`}
                </span>
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setCurrentBlock(selectedPlace.id, 'manual')}
                title="Teleport here (I'm at this block)"
                className="rounded-full bg-[#F4F1EA] px-4 py-3 font-display text-xs font-semibold text-[#1D2440] hover:bg-[#EDE9FE]"
              >
                I&apos;m Here
              </motion.button>
            </div>
          </div>
        )}

        {/* 2. SEARCH & AUTOCOMPLETE SHEET (Top-Pinned Input + Flat Divided Rows) */}
        {activeSheet === 'search' && (
          <div>
            <div className="sticky top-0 z-10 bg-[#FFFDF9] pb-2">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="campus-search-input"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#525B7A]"
                >
                  Find a Campus Block, Lab, or Canteen
                </label>
                <button
                  type="button"
                  onClick={() => setActiveSheet('none')}
                  aria-label="Close search"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#5A4FE8]" />
                <input
                  id="campus-search-input"
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search Library, CSE, ME, Canteen, Temple…"
                  className="w-full rounded-2xl border border-[#1D2440]/15 bg-[#F4F1EA] py-3 pl-10 pr-4 text-sm font-semibold text-[#1D2440] placeholder:text-[#6E7794] focus:border-[#5A4FE8] focus:bg-[#FFFDF9] focus:outline-none"
                />
              </div>

              {/* Category Filter Chips (Law of Similarity roof pastel dots) */}
              <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                {CATEGORY_FILTERS.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-[#5A4FE8] text-white'
                          : 'bg-[#F4F1EA] text-[#1D2440] hover:bg-[#EDE9FE]'
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full border border-[#1D2440]/20"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Flat Proximity-Grouped Result Rows with 1px Single-Edge Dividers */}
            <div className="mt-1 divide-y divide-[#1D2440]/[0.07]">
              {filteredPlaces.length === 0 ? (
                <div className="py-8 text-center text-sm text-[#525B7A]">
                  No blocks match &ldquo;{query}&rdquo;. Try searching{' '}
                  <button
                    type="button"
                    onClick={() => setQuery('Library')}
                    className="font-semibold text-[#5A4FE8] underline"
                  >
                    Library
                  </button>{' '}
                  or{' '}
                  <button
                    type="button"
                    onClick={() => setQuery('CSE')}
                    className="font-semibold text-[#5A4FE8] underline"
                  >
                    CSE
                  </button>
                  .
                </div>
              ) : (
                filteredPlaces.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => selectDestination(place.id)}
                    className="flex w-full items-center justify-between py-3 text-left transition-colors hover:bg-[#F4F1EA]/60 px-1 rounded-lg"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#1D2440]/20"
                        style={{ backgroundColor: place.roofColor }}
                      />
                      <div className="min-w-0">
                        <div className="truncate font-display text-sm font-bold text-[#1D2440]">
                          {place.name}
                        </div>
                        <div className="truncate text-xs text-[#525B7A]">
                          {place.categoryLabel} · {place.aliases.slice(0, 2).join(', ')}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6E7794]" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* 3. MENU SHEET (Strictly the 5 Items from Section 7.2) */}
        {activeSheet === 'menu' && (
          <div>
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D2440]">
                  Campus World Menu
                </h2>
                <p className="text-xs text-[#525B7A]">
                  Exploring as {profile.displayName} &amp; {profile.petName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close menu"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1 divide-y divide-[#1D2440]/[0.07]">
              {[
                {
                  id: 'passport',
                  label: 'Campus Passport',
                  sub: `${discoveredCount}/${TOTAL_PASSPORT_STAMPS} stamps · Lv. ${passportLevel.level} ${passportLevel.title}`,
                  icon: Award,
                  onClick: () => setActiveSheet('passport'),
                },
                {
                  id: 'navigate',
                  label: 'Navigate',
                  sub: 'Search campus blocks & calculate shortest routes',
                  icon: Navigation,
                  onClick: () => setActiveSheet('search'),
                },
                {
                  id: 'events',
                  label: 'Events',
                  sub: `${events.length} campus happenings today & tomorrow`,
                  icon: Calendar,
                  onClick: () => setActiveSheet('events'),
                },
                {
                  id: 'explore',
                  label: 'Explore (Set Starting Block)',
                  sub: `Currently near ${currentPlace.name}`,
                  icon: Compass,
                  onClick: () => setActiveSheet('location-picker'),
                },
                {
                  id: 'character',
                  label: 'My Character & Pet',
                  sub: `Customize ${profile.displayName} & ${profile.petName}`,
                  icon: User,
                  onClick: () => {
                    setActiveSheet('none');
                    setUIMode('onboarding-avatar');
                  },
                },
                {
                  id: 'settings',
                  label: 'Settings & Demo Mode',
                  sub: demoMode
                    ? 'Demo Simulator active · Replay onboarding'
                    : 'Live GPS active · Replay onboarding',
                  icon: Settings,
                  onClick: () => setActiveSheet('settings'),
                },
                ...(accountName ? [{
                  id: 'logout',
                  label: signingOut ? 'Logging out…' : 'Log out',
                  sub: accountName,
                  icon: LogOut,
                  onClick: openAccount,
                }] : []),
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={item.id === 'logout' && signingOut}
                    onClick={item.onClick}
                    className="flex w-full items-center justify-between py-3.5 text-left hover:bg-[#F4F1EA]/60 px-1 rounded-lg"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EDE9FE] text-[#5A4FE8]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <div className="font-display text-sm font-bold text-[#1D2440]">
                          {item.label}
                        </div>
                        <div className="text-xs text-[#525B7A]">{item.sub}</div>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#6E7794]" />
                  </button>
                );
              })}
              {accountError && <p role="alert">{accountError}</p>}
            </div>
          </div>
        )}

        {/* 4. EVENTS SHEET (5 Seeded Campus Events with "Take me here" routing) */}
        {activeSheet === 'events' && (
          <div>
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D2440]">
                  Happening on Campus
                </h2>
                <p className="text-xs text-[#525B7A]">
                  Tap any event to fly to its building or walk right there.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close events"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1 divide-y divide-[#1D2440]/[0.07]">
              {events.map((ev) => {
                const place = PLACES_BY_ID[ev.placeId];
                return (
                  <div key={ev.id} className="py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EDE9FE] px-2.5 py-0.5 text-[11px] font-bold text-[#5A4FE8]">
                        {ev.isLiveNow && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#FF7E6B]" />
                        )}
                        {ev.tag} · {place?.shortLabel ?? ev.placeId}
                      </span>
                      <span className="text-xs font-medium text-[#525B7A]">
                        {ev.timeLabel}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-bold text-[#1D2440]">
                      {ev.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#525B7A]">{ev.description}</p>
                    <div className="mt-2.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => selectDestination(ev.placeId)}
                        className="rounded-full bg-[#F4F1EA] px-3.5 py-1.5 font-display text-xs font-semibold text-[#1D2440]"
                      >
                        Preview on Map
                      </button>
                      <button
                        type="button"
                        onClick={() => startWalk(ev.placeId)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#5A4FE8] px-4 py-1.5 font-display text-xs font-semibold text-white"
                      >
                        <Navigation className="h-3 w-3" />
                        <span>Take me here</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 5. LOCATION PICKER SHEET ("I'm at: [Place]" 1-Tap Demo Teleporter) */}
        {activeSheet === 'location-picker' && (
          <div>
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D2440]">
                  I&apos;m currently at…
                </h2>
                <p className="text-xs text-[#525B7A]">
                  Pick any block to teleport your character &amp; set your route origin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close location picker"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1 divide-y divide-[#1D2440]/[0.07]">
              {CAMPUS_PLACES.map((place) => {
                const isCurrent = place.id === currentBlockId;
                return (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => setCurrentBlock(place.id, 'manual')}
                    className="flex w-full items-center justify-between py-3 text-left hover:bg-[#F4F1EA]/60 px-1 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <MapPin
                        className={`h-4 w-4 ${
                          isCurrent ? 'text-[#5A4FE8]' : 'text-[#6E7794]'
                        }`}
                      />
                      <div>
                        <div className="font-display text-sm font-bold text-[#1D2440]">
                          {place.name}
                        </div>
                        <div className="text-xs text-[#525B7A]">{place.categoryLabel}</div>
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EDE9FE] px-2.5 py-0.5 text-xs font-bold text-[#5A4FE8]">
                        <Check className="h-3.5 w-3.5" />
                        Here
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 6. CAMPUS PASSPORT SHEET (21 Collectible Building Stamps, XP & Achievement Badges) */}
        {activeSheet === 'passport' && (
          <div>
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#1D2440]/[0.07]">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2F1FE] px-2.5 py-0.5 text-xs font-bold text-[#5A4FE8]">
                  <Award className="h-3.5 w-3.5" />
                  <span>
                    Lv. {passportLevel.level} · {passportLevel.title}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-xl font-bold text-[#1D2440]">
                  Campus Passport
                </h2>
                <p className="text-xs text-[#5B6384]">
                  Walk to blocks to stamp all {TOTAL_PASSPORT_STAMPS} campus spots. Tap any stamp to go!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close campus passport"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F7F4EC] text-[#5B6384] hover:text-[#1D2440]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* XP Progress & 3 Inline Metrics (Zero nested cards, tabular-nums) */}
            <div className="py-3.5 border-b border-[#1D2440]/[0.07]">
              <div className="flex items-center justify-between text-xs font-bold text-[#1D2440] tabular-nums">
                <span>{passportLevel.currentXp} XP</span>
                <span className="text-[#5B6384]">
                  {passportLevel.nextLevelXp
                    ? `${passportLevel.nextLevelXp - passportLevel.currentXp} XP to Lv. ${passportLevel.level + 1}`
                    : 'Max Explorer Rank'}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#F7F4EC]">
                <div
                  className="h-full rounded-full bg-[#5A4FE8] transition-all duration-300"
                  style={{ width: `${passportLevel.progressPct}%` }}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 divide-x divide-[#1D2440]/[0.07] text-center tabular-nums">
                <div className="px-1">
                  <div className="font-display text-lg font-bold text-[#1D2440]">
                    {discoveredCount}/{TOTAL_PASSPORT_STAMPS}
                  </div>
                  <div className="text-[11px] font-medium text-[#5B6384]">Stamps</div>
                </div>
                <div className="px-1">
                  <div className="font-display text-lg font-bold text-[#1D2440]">
                    {passport.totalSteps.toLocaleString()}
                  </div>
                  <div className="text-[11px] font-medium text-[#5B6384]">Steps</div>
                </div>
                <div className="px-1">
                  <div className="font-display text-lg font-bold text-[#1D2440]">
                    {passport.totalDistanceM >= 1000
                      ? `${(passport.totalDistanceM / 1000).toFixed(1)} km`
                      : `${passport.totalDistanceM} m`}
                  </div>
                  <div className="text-[11px] font-medium text-[#5B6384]">Walked</div>
                </div>
              </div>
            </div>

            {/* 6 Collectible Explorer Badges (Horizontal scrollable rail) */}
            <div className="py-3.5 border-b border-[#1D2440]/[0.07]">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5B6384]">
                  Badges
                </span>
                <span className="text-xs font-bold text-[#5A4FE8] tabular-nums">
                  {passportBadges.filter((b) => b.unlocked).length}/{passportBadges.length} unlocked
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {passportBadges.map((badge) => {
                  const Icon = BADGE_ICON_MAP[badge.icon];
                  return (
                    <div
                      key={badge.id}
                      title={badge.description}
                      className={`flex w-[112px] shrink-0 flex-col items-start rounded-2xl p-2.5 ${
                        badge.unlocked
                          ? 'bg-[#F2F1FE] text-[#1D2440]'
                          : 'bg-[#F7F4EC] text-[#5B6384] opacity-75'
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-xl ${
                          badge.unlocked
                            ? 'bg-[#5A4FE8] text-white'
                            : 'bg-[#FFFDF9] text-[#5B6384]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <div className="mt-2 line-clamp-1 font-display text-xs font-semibold">
                        {badge.label}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-[#5B6384]">
                        {badge.description}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 21 Interactive Building Stamps Grid */}
            <div className="pt-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[#5B6384]">
                  All {TOTAL_PASSPORT_STAMPS} Campus Stamps
                </span>
                <span className="text-[11px] font-medium text-[#5B6384]">
                  Tap any block to navigate
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {PIXEL_BUILDINGS.map((b) => {
                  const record = passport.discovered[b.id];
                  const stamped = Boolean(record);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setActiveSheet('none');
                        requestPixelDestination(b.id);
                      }}
                      className={`flex min-h-[76px] flex-col justify-between rounded-2xl p-2.5 text-left transition-transform active:scale-95 ${
                        stamped
                          ? 'bg-[#FFFDF9] border border-[#5A4FE8]/30'
                          : 'bg-[#F7F4EC]/75 border border-dashed border-[#1D2440]/15 hover:bg-[#F2F1FE]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-[#1D2440]/15"
                          style={{ backgroundColor: stamped ? b.color : '#D8D5CE' }}
                        />
                        {stamped ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#E8F8EE] px-1.5 py-0.5 text-[10px] font-bold text-[#18633A] tabular-nums">
                            <Check className="h-2.5 w-2.5 stroke-[3]" />
                            {record.visits > 1 ? `×${record.visits}` : ''}
                          </span>
                        ) : (
                          <Navigation className="h-3 w-3 text-[#5B6384]/70" />
                        )}
                      </div>
                      <div className="mt-1.5">
                        <div
                          className={`truncate font-display text-xs font-semibold ${
                            stamped ? 'text-[#1D2440]' : 'text-[#5B6384]'
                          }`}
                        >
                          {b.shortLabel}
                        </div>
                        <div className="text-[10px] font-medium text-[#5B6384]">
                          {stamped ? 'Stamped' : 'Tap to go'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {discoveredCount > 1 && (
                <div className="mt-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => resetPassport()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#F7F4EC] px-3 py-1.5 text-xs font-semibold text-[#5B6384] hover:text-[#1D2440]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Passport</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 7. SETTINGS & DEMO CONTROLS SHEET */}
        {activeSheet === 'settings' && (
          <div>
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#1D2440]">
                  Settings &amp; Demo Controls
                </h2>
                <p className="text-xs text-[#525B7A]">
                  Configure indoor classroom presentation mode or replay onboarding.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSheet('none')}
                aria-label="Close settings"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F1EA] text-[#525B7A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-2 divide-y divide-[#1D2440]/[0.07]">
              <div className="flex items-center justify-between py-3.5">
                <div>
                  <div className="font-display text-sm font-bold text-[#1D2440]">
                    Demo Mode (Simulated Walk &amp; Pacing Pill)
                  </div>
                  <div className="text-xs text-[#525B7A]">
                    Enables [Pause · 1× · 4×] walk controls and manual &ldquo;I&apos;m at&rdquo; teleporting
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={demoMode}
                  onClick={() => setDemoMode(!demoMode)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                    demoMode ? 'bg-[#5A4FE8]' : 'bg-[#1D2440]/20'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                      demoMode ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="py-3.5">
                <div className="font-display text-sm font-bold text-[#1D2440]">
                  Account
                </div>
                <p className="mt-0.5 text-xs text-[#525B7A]">
                  {accountName ? 'Signed in as ' + accountName : 'Exploring as a guest'}
                </p>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={openAccount}
                  className="mt-2.5 inline-flex items-center gap-2 rounded-full bg-[#EDE9FE] px-4 py-2 font-display text-xs font-bold text-[#5A4FE8]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{accountName ? 'Log out' : 'Log in or create account'}</span>
                </button>
                {accountError && <p role="alert">{accountError}</p>}
              </div>
            </div>
          </div>
        )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
