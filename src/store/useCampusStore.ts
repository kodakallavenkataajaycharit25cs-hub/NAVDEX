import type { LiveFix } from '../location/watchCampusGps';
import { distanceXZ } from '../navigation/projection';
import { create } from 'zustand';
import { PLACES_BY_ID } from '../data/campusPlaces';
import { CampusEvent, SEEDED_EVENTS } from '../data/campusEvents';
import { evaluateCampusLocation, LocationSource } from '../location/locationEngine';
import { findRoute, RouteResult } from '../navigation/astar';
import {
  applyPassportVisit,
  CampusPassportState,
  createInitialPassport,
  safeLoadPassport,
  safeSavePassport,
  StampToastEvent,
} from './passport';
import {
  DEFAULT_PROFILE,
  safeLoadStorage,
  safeSaveStorage,
  sanitizeName,
  UserCharacterProfile,
} from './storage';
import { teleportCharacterInRef } from './worldMotionRef';

export type UIMode =
  | 'auth'
  | 'onboarding-avatar'
  | 'onboarding-pet'
  | 'explore'
  | 'walk'
  | 'arrived';

export type ActiveSheet =
  | 'none'
  | 'search'
  | 'destination'
  | 'menu'
  | 'events'
  | 'location-picker'
  | 'passport'
  | 'settings';

export type DemoSpeed = 0 | 1 | 4;

export interface CampusStoreState {
  accountName: string | null;
  acceptAccount: (username: string) => void;
  uiMode: UIMode;
  activeSheet: ActiveSheet;
  profile: UserCharacterProfile;
  demoMode: boolean;
  locationSource: LocationSource;
  liveFix: LiveFix | null;
  updateLiveFix: (fix: LiveFix) => void;
  offCampusBanner: boolean;
  currentBlockId: string;
  clusterCandidates: string[];
  selectedPlaceId: string | null;
  activeEvent: CampusEvent | null;
  events: CampusEvent[];
  activeRoute: RouteResult | null;
  demoSpeed: DemoSpeed;
  walkProgressM: number;
  currentDirectionIndex: number;
  announcement: string;
  webglLost: boolean;
  passport: CampusPassportState;
  recentStampToast: StampToastEvent | null;
  pendingPixelDestId: string | null;

  // Actions
  setUIMode: (mode: UIMode) => void;
  setActiveSheet: (sheet: ActiveSheet) => void;
  updateProfile: (partial: Partial<UserCharacterProfile>) => void;
  setCurrentBlock: (blockId: string, source?: LocationSource) => void;
  selectDestination: (placeId: string) => void;
  requestPixelDestination: (pixelBuildingId: string | null) => void;
  recordPassportVisit: (placeOrPixelId: string, distanceM?: number, onlyIfNew?: boolean) => void;
  dismissStampToast: () => void;
  resetPassport: () => void;
  startWalk: (destPlaceId?: string) => void;
  stopWalk: () => void;
  setDemoSpeed: (speed: DemoSpeed) => void;
  syncWalkProgressFromFrame: (distM: number, currentBlockId: string) => void;
  triggerArrival: () => void;
  setDemoMode: (enabled: boolean) => void;
  openEventDetail: (event: CampusEvent) => void;
  replayOnboarding: () => void;
  openCharacterStudio: () => void;
  setWebglLost: (lost: boolean) => void;
}

const persisted = safeLoadStorage();
const initialBlock = PLACES_BY_ID[persisted.lastBlockId] ? persisted.lastBlockId : 'GATE';
const initialPlace = PLACES_BY_ID[initialBlock];
const initialSnap = evaluateCampusLocation(initialPlace.worldPos);
const initialPassport = safeLoadPassport(initialSnap.nearestBlockId);

teleportCharacterInRef(
  initialPlace.entranceVisualPos.x,
  initialPlace.entranceVisualPos.z,
  0
);

export const useCampusStore = create<CampusStoreState>((set, get) => ({
  accountName: null,
  acceptAccount: username => {
    const previous = get().profile;
    const profile = previous.displayName === username && previous.email === '' ? previous : DEFAULT_PROFILE;
    set({ accountName: username });
    get().updateProfile({ ...profile, displayName: username, email: '', onboardingComplete: true });
  },
  uiMode: persisted.profile.onboardingComplete && persisted.profile.email === 'guest@campus.edu' ? 'explore' : 'auth',
  activeSheet: 'none',
  profile: persisted.profile,
  demoMode: persisted.demoMode,
  locationSource: persisted.demoMode ? 'manual' : 'gps',
  liveFix: null,
  updateLiveFix: (fix) => {
    const state = get();
    if (state.demoMode) return;
    const snap = evaluateCampusLocation(fix.world);
    set({ liveFix: fix, currentBlockId: snap.nearestBlockId, clusterCandidates: snap.clusterCandidates, locationSource: 'gps' });
    // Auto-discover new campus stamps when physically standing near a block with accurate GPS
    if (fix.accuracy <= 30 && snap.nearestDistanceM <= 25) {
      get().recordPassportVisit(snap.nearestBlockId, 0, true);
    }
    if (state.uiMode === 'walk' && state.activeRoute && state.selectedPlaceId) {
      const dest = PLACES_BY_ID[state.selectedPlaceId];
      const remaining = distanceXZ(fix.world, dest.worldPos);
      if (fix.accuracy <= dest.arrivalRadiusM && remaining <= dest.arrivalRadiusM) {
        get().triggerArrival();
      } else {
        const progress = Math.max(0, state.activeRoute.totalDistanceM - remaining * 1.18);
        get().syncWalkProgressFromFrame(progress, snap.nearestBlockId);
      }
    }
  },
  offCampusBanner: false,
  currentBlockId: initialSnap.nearestBlockId,
  clusterCandidates: initialSnap.clusterCandidates,
  selectedPlaceId: null,
  activeEvent: SEEDED_EVENTS[0],
  events: SEEDED_EVENTS,
  activeRoute: null,
  demoSpeed: 1,
  walkProgressM: 0,
  currentDirectionIndex: 0,
  announcement: `Welcome to Campus World. Currently near ${initialPlace.name}.`,
  webglLost: false,
  passport: initialPassport,
  recentStampToast: null,
  pendingPixelDestId: null,

  setUIMode: (mode) => set({ uiMode: mode }),

  setActiveSheet: (sheet) => set({ activeSheet: sheet }),

  requestPixelDestination: (pixelBuildingId) => set({ pendingPixelDestId: pixelBuildingId }),

  recordPassportVisit: (placeOrPixelId, distanceM = 0, onlyIfNew = false) => {
    const { next, toast } = applyPassportVisit(get().passport, placeOrPixelId, distanceM, onlyIfNew);
    if (!toast) return;
    safeSavePassport(next);
    set({
      passport: next,
      recentStampToast: toast.isNew ? toast : get().recentStampToast,
      announcement: toast.isNew
        ? `New Campus Passport stamp unlocked: ${toast.buildingName}! +${toast.xpGained} XP.`
        : get().announcement,
    });
  },

  dismissStampToast: () => set({ recentStampToast: null }),

  resetPassport: () => {
    const fresh = createInitialPassport(get().currentBlockId);
    safeSavePassport(fresh);
    set({
      passport: fresh,
      recentStampToast: null,
      announcement: 'Campus Passport reset.',
    });
  },

  updateProfile: (partial) => {
    const current = get().profile;
    const updated: UserCharacterProfile = {
      ...current,
      ...partial,
      displayName:
        partial.displayName !== undefined
          ? sanitizeName(partial.displayName, current.displayName)
          : current.displayName,
      petName:
        partial.petName !== undefined
          ? sanitizeName(partial.petName, current.petName)
          : current.petName,
    };
    set({ profile: updated });
    safeSaveStorage({
      version: 'navdex_v1',
      profile: updated,
      lastBlockId: get().currentBlockId,
      demoMode: get().demoMode,
    });
  },

  setCurrentBlock: (blockId, source = 'manual') => {
    const place = PLACES_BY_ID[blockId];
    if (!place) return;
    if (source === 'manual' && !get().demoMode) get().setDemoMode(true);
    const snap = evaluateCampusLocation(place.worldPos);
    teleportCharacterInRef(
      place.entranceVisualPos.x,
      place.entranceVisualPos.z,
      0
    );

    const selected = get().selectedPlaceId;
    const updatedRoute = selected ? findRoute(blockId, selected) : null;

    set({
      currentBlockId: blockId,
      clusterCandidates: snap.clusterCandidates,
      locationSource: source,
      activeRoute: updatedRoute && updatedRoute.ok ? updatedRoute : null,
      activeSheet: get().activeSheet === 'location-picker' ? 'none' : get().activeSheet,
      announcement: `Location set to ${place.name}.`,
    });

    safeSaveStorage({
      version: 'navdex_v1',
      profile: get().profile,
      lastBlockId: blockId,
      demoMode: get().demoMode,
    });
  },

  selectDestination: (placeId) => {
    const place = PLACES_BY_ID[placeId];
    if (!place) return;
    const startId = get().currentBlockId;
    const route = findRoute(startId, placeId);

    set({
      selectedPlaceId: placeId,
      activeRoute: route.ok ? route : null,
      activeSheet: 'destination',
      uiMode: 'explore',
      announcement: `Showing ${place.name}. ${route.totalDistanceM} metres, about ${route.estimatedMinutes} minute walk.`,
    });
  },

  startWalk: (destPlaceId) => {
    const targetId = destPlaceId ?? get().selectedPlaceId;
    if (!targetId) return;
    const startId = get().currentBlockId;
    const route = findRoute(startId, targetId);
    if (!route.ok) return;

    if (get().demoMode && (startId === targetId || route.totalDistanceM === 0)) {
      set({
        selectedPlaceId: targetId,
        activeRoute: route,
        uiMode: 'arrived',
        activeSheet: 'none',
        announcement: `You have arrived at ${PLACES_BY_ID[targetId]?.name ?? targetId}!`,
      });
      return;
    }

    const firstPt = route.pawTrailPoints[0];
    if (firstPt) {
      teleportCharacterInRef(firstPt.x, firstPt.z, firstPt.heading);
    }

    set({
      selectedPlaceId: targetId,
      activeRoute: route,
      uiMode: 'walk',
      activeSheet: 'none',
      demoSpeed: 1,
      walkProgressM: 0,
      currentDirectionIndex: 0,
      announcement: `Started walking to ${PLACES_BY_ID[targetId]?.name ?? targetId}. Follow ${get().profile.petName}!`,
    });
  },

  stopWalk: () => {
    const currPlace = PLACES_BY_ID[get().currentBlockId];
    if (currPlace) {
      teleportCharacterInRef(
        currPlace.entranceVisualPos.x,
        currPlace.entranceVisualPos.z,
        0
      );
    }
    set({
      uiMode: 'explore',
      activeSheet: 'none',
      demoSpeed: 1,
      walkProgressM: 0,
      announcement: 'Walk stopped. Back to explore view.',
    });
  },

  setDemoSpeed: (speed) => {
    set({
      demoSpeed: speed,
      announcement:
        speed === 0
          ? `Walk paused. ${get().profile.petName} is sitting and waiting.`
          : `Walk speed set to ${speed}x.`,
    });
  },

  syncWalkProgressFromFrame: (distM, nearestId) => {
    const route = get().activeRoute;
    if (!route) return;
    const total = Math.max(1, route.totalDistanceM);
    const ratio = Math.min(1, distM / total);
    const dirIdx = Math.min(
      route.directions.length - 1,
      Math.floor(ratio * route.directions.length)
    );
    const snap = evaluateCampusLocation(PLACES_BY_ID[nearestId]?.worldPos ?? { x: 0, z: 0 });
    set({
      walkProgressM: Math.round(distM),
      currentBlockId: nearestId,
      clusterCandidates: snap.clusterCandidates,
      currentDirectionIndex: dirIdx,
    });
  },

  triggerArrival: () => {
    const destId = get().selectedPlaceId ?? get().currentBlockId;
    const destPlace = PLACES_BY_ID[destId];
    const walkedM = get().activeRoute?.totalDistanceM ?? 0;
    if (destPlace) {
      teleportCharacterInRef(
        destPlace.entranceVisualPos.x,
        destPlace.entranceVisualPos.z,
        0
      );
    }
    get().recordPassportVisit(destId, walkedM, false);
    set({
      uiMode: 'arrived',
      activeSheet: 'none',
      currentBlockId: destId,
      walkProgressM: walkedM,
      announcement: `You and ${get().profile.petName} made it to ${destPlace?.name ?? destId}!`,
    });
  },

  setDemoMode: (enabled) => {
    set({
      demoMode: enabled,
      liveFix: null,
      locationSource: enabled ? 'manual' : 'gps',
    });
    safeSaveStorage({
      version: 'navdex_v1',
      profile: get().profile,
      lastBlockId: get().currentBlockId,
      demoMode: enabled,
    });
  },

  openEventDetail: (event) => {
    const route = findRoute(get().currentBlockId, event.placeId);
    set({
      activeEvent: event,
      selectedPlaceId: event.placeId,
      activeRoute: route.ok ? route : null,
      activeSheet: 'destination',
      announcement: `Event ${event.title} at ${PLACES_BY_ID[event.placeId]?.name ?? event.placeId}.`,
    });
  },

  replayOnboarding: () => {
    set({
      uiMode: 'auth',
      activeSheet: 'none',
      selectedPlaceId: null,
      announcement: 'Replaying welcome and onboarding flow.',
    });
  },

  openCharacterStudio: () => {
    set({
      uiMode: 'onboarding-avatar',
      activeSheet: 'none',
      selectedPlaceId: null,
      announcement: 'Opened live 3D Character and Pet Studio.',
    });
  },

  setWebglLost: (lost) => set({ webglLost: lost }),
}));
