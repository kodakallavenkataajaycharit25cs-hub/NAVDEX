import { getPixelBuilding, PIXEL_BUILDINGS, resolvePixelBuildingId } from '../pixel/pixelTilemap';

export interface StampRecord {
  firstVisitedAt: string;
  visits: number;
}

export interface CampusPassportState {
  version: 'navdex_passport_v1';
  discovered: Record<string, StampRecord>;
  totalSteps: number;
  totalDistanceM: number;
  xp: number;
}

export interface StampToastEvent {
  buildingId: string;
  buildingName: string;
  xpGained: number;
  isNew: boolean;
  totalDiscovered: number;
  timestamp: number;
}

export interface PassportLevelInfo {
  level: number;
  title: string;
  currentXp: number;
  nextLevelXp: number | null;
  progressPct: number;
}

export interface PassportBadge {
  id: string;
  label: string;
  description: string;
  icon: 'footprints' | 'cpu' | 'coffee' | 'trophy' | 'compass' | 'award';
  unlocked: boolean;
}

export const PASSPORT_STORAGE_KEY = 'navdex_passport_v1';
export const TOTAL_PASSPORT_STAMPS = PIXEL_BUILDINGS.length; // 21 real map buildings
export const XP_NEW_STAMP = 50;
export const XP_REVISIT = 15;

const LEVELS: Array<{ level: number; minXp: number; title: string }> = [
  { level: 1, minXp: 0, title: 'Fresher' },
  { level: 2, minXp: 100, title: 'Campus Regular' },
  { level: 3, minXp: 250, title: 'Shortcut Finder' },
  { level: 4, minXp: 500, title: 'Block Legend' },
  { level: 5, minXp: 900, title: 'Campus Master' },
];

export function createInitialPassport(initialBlockId = 'GATE'): CampusPassportState {
  const resolved = resolvePixelBuildingId(initialBlockId) ?? 'GATE';
  return {
    version: 'navdex_passport_v1',
    discovered: {
      [resolved]: {
        firstVisitedAt: new Date().toISOString(),
        visits: 1,
      },
    },
    totalSteps: 0,
    totalDistanceM: 0,
    xp: 25,
  };
}

export function safeLoadPassport(
  initialBlockId = 'GATE',
  storage: Pick<Storage, 'getItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): CampusPassportState {
  if (!storage) return createInitialPassport(initialBlockId);
  try {
    const raw = storage.getItem(PASSPORT_STORAGE_KEY);
    if (!raw) return createInitialPassport(initialBlockId);
    const parsed = JSON.parse(raw) as Partial<CampusPassportState>;
    if (!parsed || parsed.version !== 'navdex_passport_v1' || typeof parsed.discovered !== 'object') {
      return createInitialPassport(initialBlockId);
    }

    const cleanDiscovered: Record<string, StampRecord> = {};
    for (const [id, rec] of Object.entries(parsed.discovered ?? {})) {
      const resolved = resolvePixelBuildingId(id);
      if (!resolved || !rec || typeof rec !== 'object') continue;
      cleanDiscovered[resolved] = {
        firstVisitedAt:
          typeof rec.firstVisitedAt === 'string' ? rec.firstVisitedAt : new Date().toISOString(),
        visits: typeof rec.visits === 'number' && rec.visits >= 1 ? Math.floor(rec.visits) : 1,
      };
    }

    return {
      version: 'navdex_passport_v1',
      discovered:
        Object.keys(cleanDiscovered).length > 0
          ? cleanDiscovered
          : createInitialPassport(initialBlockId).discovered,
      totalSteps:
        typeof parsed.totalSteps === 'number' && Number.isFinite(parsed.totalSteps)
          ? Math.max(0, Math.round(parsed.totalSteps))
          : 0,
      totalDistanceM:
        typeof parsed.totalDistanceM === 'number' && Number.isFinite(parsed.totalDistanceM)
          ? Math.max(0, Math.round(parsed.totalDistanceM))
          : 0,
      xp:
        typeof parsed.xp === 'number' && Number.isFinite(parsed.xp)
          ? Math.max(0, Math.round(parsed.xp))
          : 25,
    };
  } catch {
    return createInitialPassport(initialBlockId);
  }
}

export function safeSavePassport(
  state: CampusPassportState,
  storage: Pick<Storage, 'setItem'> | null = typeof window !== 'undefined' ? window.localStorage : null
): void {
  if (!storage) return;
  try {
    storage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota / private browsing storage errors
  }
}

/**
 * Pure transition: stamps a building visit (new discovery or revisit), accumulates walked distance
 * and steps, and returns the updated passport + optional toast payload.
 */
export function applyPassportVisit(
  current: CampusPassportState,
  placeOrPixelId: string,
  distanceM = 0,
  onlyIfNew = false
): { next: CampusPassportState; toast: StampToastEvent | null } {
  const building = getPixelBuilding(placeOrPixelId);
  if (!building) return { next: current, toast: null };

  const existing = current.discovered[building.id];
  const isNew = !existing;
  if (!isNew && onlyIfNew) {
    return { next: current, toast: null };
  }

  const cleanDistM = Math.max(0, Math.round(distanceM));
  const stepsAdded = cleanDistM > 0 ? Math.max(1, Math.round(cleanDistM / 0.74)) : 0;
  const xpGained = isNew ? XP_NEW_STAMP : XP_REVISIT;

  const discovered: Record<string, StampRecord> = {
    ...current.discovered,
    [building.id]: isNew
      ? { firstVisitedAt: new Date().toISOString(), visits: 1 }
      : { ...existing, visits: existing.visits + 1 },
  };

  const next: CampusPassportState = {
    version: 'navdex_passport_v1',
    discovered,
    totalSteps: current.totalSteps + stepsAdded,
    totalDistanceM: current.totalDistanceM + cleanDistM,
    xp: current.xp + xpGained,
  };

  const toast: StampToastEvent = {
    buildingId: building.id,
    buildingName: building.name,
    xpGained,
    isNew,
    totalDiscovered: Object.keys(discovered).length,
    timestamp: Date.now(),
  };

  return { next, toast };
}

export function getPassportLevel(xp: number): PassportLevelInfo {
  const safeXp = Math.max(0, Math.round(xp));
  let current = LEVELS[0];
  let next: (typeof LEVELS)[number] | null = LEVELS[1] ?? null;

  for (let i = 0; i < LEVELS.length; i++) {
    if (safeXp >= LEVELS[i].minXp) {
      current = LEVELS[i];
      next = LEVELS[i + 1] ?? null;
    }
  }

  const progressPct = next
    ? Math.min(
        100,
        Math.max(0, Math.round(((safeXp - current.minXp) / (next.minXp - current.minXp)) * 100))
      )
    : 100;

  return {
    level: current.level,
    title: current.title,
    currentXp: safeXp,
    nextLevelXp: next ? next.minXp : null,
    progressPct,
  };
}

export function getPassportBadges(passport: CampusPassportState): PassportBadge[] {
  const has = (id: string) => Boolean(passport.discovered[id]);
  const count = Object.keys(passport.discovered).length;

  return [
    {
      id: 'first-steps',
      label: 'First Footsteps',
      description: 'Discover 2 campus blocks',
      icon: 'footprints',
      unlocked: count >= 2,
    },
    {
      id: 'tech-wing',
      label: 'Tech Wing Tour',
      description: 'Stamp CSE, ECE & AI/ML · IT',
      icon: 'cpu',
      unlocked: has('CSE') && has('ECE') && has('AIML'),
    },
    {
      id: 'canteen-regular',
      label: 'Canteen Regular',
      description: 'Visit the Campus Canteen',
      icon: 'coffee',
      unlocked: has('CANTEEN'),
    },
    {
      id: 'sports-star',
      label: 'Sports Star',
      description: 'Stamp Cricket, Football & Basketball',
      icon: 'trophy',
      unlocked: has('CRICKET') && has('FOOTBALL') && has('BASKETBALL'),
    },
    {
      id: 'halfway',
      label: 'Campus Explorer',
      description: 'Discover 10+ campus blocks',
      icon: 'compass',
      unlocked: count >= 10,
    },
    {
      id: 'completionist',
      label: 'Full Passport',
      description: `Collect all ${TOTAL_PASSPORT_STAMPS} campus stamps`,
      icon: 'award',
      unlocked: count >= TOTAL_PASSPORT_STAMPS,
    },
  ];
}
