import { describe, expect, it } from 'vitest';
import { PIXEL_BUILDINGS } from '../../pixel/pixelTilemap';
import {
  applyPassportVisit,
  createInitialPassport,
  getPassportBadges,
  getPassportLevel,
  PASSPORT_STORAGE_KEY,
  safeLoadPassport,
  safeSavePassport,
  TOTAL_PASSPORT_STAMPS,
  XP_NEW_STAMP,
  XP_REVISIT,
} from '../passport';

describe('Campus Passport Engine (passport.ts)', () => {
  it('initializes with starting block stamped and awards XP/steps on new discoveries & revisits', () => {
    const init = createInitialPassport('GATE');
    expect(Object.keys(init.discovered)).toEqual(['GATE']);
    expect(init.xp).toBe(25);

    const first = applyPassportVisit(init, 'AIML', 148);
    expect(first.toast?.isNew).toBe(true);
    expect(first.toast?.xpGained).toBe(XP_NEW_STAMP);
    expect(first.toast?.totalDiscovered).toBe(2);
    expect(first.next.xp).toBe(25 + XP_NEW_STAMP);
    expect(first.next.totalDistanceM).toBe(148);
    expect(first.next.totalSteps).toBe(Math.round(148 / 0.74));
    expect(first.next.discovered.AIML.visits).toBe(1);

    // Revisit increments visit count and adds revisit XP
    const revisit = applyPassportVisit(first.next, 'AIML', 74);
    expect(revisit.toast?.isNew).toBe(false);
    expect(revisit.toast?.xpGained).toBe(XP_REVISIT);
    expect(revisit.next.discovered.AIML.visits).toBe(2);
    expect(revisit.next.totalDistanceM).toBe(222);

    // onlyIfNew skips already-stamped buildings
    const skipped = applyPassportVisit(revisit.next, 'AIML', 0, true);
    expect(skipped.toast).toBeNull();
    expect(skipped.next).toBe(revisit.next);
  });

  it('computes explorer levels and unlocks all 6 achievement badges correctly', () => {
    expect(getPassportLevel(0).title).toBe('Fresher');
    expect(getPassportLevel(120).level).toBe(2);
    expect(getPassportLevel(300).level).toBe(3);
    expect(getPassportLevel(600).level).toBe(4);
    expect(getPassportLevel(950)).toMatchObject({ level: 5, title: 'Campus Master', progressPct: 100 });

    let state = createInitialPassport('GATE');
    for (const id of ['CSE', 'ECE', 'AIML', 'CANTEEN', 'CRICKET', 'FOOTBALL', 'BASKETBALL']) {
      state = applyPassportVisit(state, id, 100).next;
    }

    const badges = getPassportBadges(state);
    const unlockedIds = badges.filter((b) => b.unlocked).map((b) => b.id);
    expect(unlockedIds).toContain('first-steps');
    expect(unlockedIds).toContain('tech-wing');
    expect(unlockedIds).toContain('canteen-regular');
    expect(unlockedIds).toContain('sports-star');
    expect(unlockedIds).not.toContain('completionist');

    // Stamp all 21 buildings -> unlocks Full Passport
    for (const b of PIXEL_BUILDINGS) {
      state = applyPassportVisit(state, b.id, 50, true).next;
    }
    expect(Object.keys(state.discovered)).toHaveLength(TOTAL_PASSPORT_STAMPS);
    expect(getPassportBadges(state).every((b) => b.unlocked)).toBe(true);
  });

  it('persists cleanly to storage and recovers safely from corrupted JSON', () => {
    const store = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    const passport = applyPassportVisit(createInitialPassport('GATE'), 'CSE', 140).next;
    safeSavePassport(passport, mockStorage);
    const loaded = safeLoadPassport('GATE', mockStorage);
    expect(Object.keys(loaded.discovered)).toEqual(['GATE', 'CSE']);
    expect(loaded.totalDistanceM).toBe(140);

    // Corrupted JSON falls back cleanly without throwing
    store.set(PASSPORT_STORAGE_KEY, '{broken_json');
    const recovered = safeLoadPassport('GATE', mockStorage);
    expect(Object.keys(recovered.discovered)).toEqual(['GATE']);
  });
});
