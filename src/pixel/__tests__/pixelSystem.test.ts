import Fuse from 'fuse.js';
import { describe, expect, it } from 'vitest';
import { CAMPUS_PLACES, PLACES_BY_ID } from '../../data/campusPlaces';
import { shouldRenderOnboardingModal } from '../../ui/AuthAndOnboardingModal';
import { PixelPetGenerator } from '../pixelPetGenerator';
import { getSpriteSheetUrl, PixelSpriteGenerator } from '../pixelSpriteGenerator';
import {
  CAMPUS_TILE_ORIGIN_X,
  CAMPUS_TILE_ORIGIN_Y,
  computeClampedWorldPosition,
  computeInitialMapZoom,
  computeMinCoverZoom,
  findPixelMapRoute,
  getPixelBuilding,
  isPositionBlocked,
  PIXEL_BUILDINGS,
  PIXEL_ROAD_EDGES,
  PIXEL_ROAD_NODES,
  pixelToWorld,
  resolvePixelBuildingId,
  TILE_SIZE,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_WIDTH,
  worldToTile,
} from '../pixelTilemap';
import { worldToPixel } from '../worldToPixel';
import {
  DEFAULT_PIXEL_CONFIG,
  PIXEL_AVATAR_PRESETS,
  PIXEL_OUTFIT_TONES,
  profileToPixelConfig,
} from '../types';

describe('Pixel System: Final World Design Map, Collision & Road A*', () => {
  it('correctly maps world coordinates to tile and pixel coordinates', () => {
    const originTile = worldToTile(0, 0);
    expect(originTile.tx).toBe(CAMPUS_TILE_ORIGIN_X);
    expect(originTile.ty).toBe(CAMPUS_TILE_ORIGIN_Y);
    expect(originTile.px).toBe(CAMPUS_TILE_ORIGIN_X * TILE_SIZE);
    expect(originTile.py).toBe(CAMPUS_TILE_ORIGIN_Y * TILE_SIZE);

    const worldBack = pixelToWorld(originTile.px, originTile.py);
    expect(worldBack.x).toBeCloseTo(0, 1);
    expect(worldBack.z).toBeCloseTo(0, 1);
  });

  it('contains all 21 buildings from the updated 2x World Design map with valid bounds', () => {
    const ids = PIXEL_BUILDINGS.map((b) => b.id);
    const expected = [
      'GATE',
      'ADM',
      'CANTEEN',
      'BASKETBALL',
      'G_HOSTEL',
      'ECE',
      'CSE',
      'BOYS_HOSTEL',
      'AIML',
      'ARC',
      'FIRST_GRADE',
      'NB',
      'GAL',
      'ARCH_STUDIO',
      'AUDI',
      'ME',
      'MBA',
      'PU',
      'CRICKET',
      'FOOTBALL',
      'PARKING',
    ];
    expect(ids).toHaveLength(21);
    for (const id of expected) {
      expect(ids).toContain(id);
    }

    for (const b of PIXEL_BUILDINGS) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.w).toBeLessThanOrEqual(WORLD_MAP_WIDTH);
      expect(b.y + b.h).toBeLessThanOrEqual(WORLD_MAP_HEIGHT);
      // Every building entrance sits on a walkable yellow road
      expect(isPositionBlocked(b.entranceX, b.entranceY)).toBe(false);
    }
  });

  it('prevents walking inside solid buildings while keeping entrances open', () => {
    const admin = PIXEL_BUILDINGS.find((b) => b.id === 'ADM')!;
    expect(isPositionBlocked(admin.x + admin.w / 2, admin.y + admin.h / 2)).toBe(true);
    expect(isPositionBlocked(admin.entranceX, admin.entranceY)).toBe(false);

    const cse = PIXEL_BUILDINGS.find((b) => b.id === 'CSE')!;
    expect(isPositionBlocked(cse.x + cse.w / 2, cse.y + cse.h / 2)).toBe(true);
    expect(isPositionBlocked(cse.entranceX, cse.entranceY)).toBe(false);
  });

  it('resolves all 25 global CAMPUS_PLACES IDs onto the 2D World Design map', () => {
    for (const place of CAMPUS_PLACES) {
      const resolved = resolvePixelBuildingId(place.id);
      expect(resolved).not.toBeNull();
    }
  });

  it('computes valid yellow-road A* routes for all 420 ordered 2D building pairs', () => {
    let validPairs = 0;
    for (const from of PIXEL_BUILDINGS) {
      for (const to of PIXEL_BUILDINGS) {
        if (from.id === to.id) continue;
        const route = findPixelMapRoute({ x: from.entranceX, y: from.entranceY }, to.id);
        expect(route.ok).toBe(true);
        expect(route.waypoints.length).toBeGreaterThan(0);
        expect(route.distanceM).toBeGreaterThan(0);
        validPairs += 1;
      }
    }
    expect(validPairs).toBe(PIXEL_BUILDINGS.length * (PIXEL_BUILDINGS.length - 1));
  });

  it('Case 004: routes IT/AIML/CSE/ECE to Main Gate via the direct North Avenue (never detouring around Gallery) and matches Dijkstra across all 420 pairs', () => {
    for (const startId of ['AIML', 'CSE', 'ECE', 'IT']) {
      const b = getPixelBuilding(startId)!;
      const route = findPixelMapRoute({ x: b.entranceX, y: b.entranceY }, 'GATE');
      expect(route.ok).toBe(true);
      expect(route.distanceM).toBeLessThan(170);
      // Must stay on northern corridor (y <= 240) — never detour south past Gallery (y = 526)
      for (const wp of route.waypoints) {
        expect(wp.y, `${startId} -> GATE detoured south to y=${wp.y}`).toBeLessThanOrEqual(240);
      }
    }

    // Mid-segment edge projection must not backtrack behind start position
    const midRoute = findPixelMapRoute({ x: 710, y: 92 }, 'GATE');
    expect(midRoute.ok).toBe(true);
    for (const wp of midRoute.waypoints) {
      expect(wp.x).toBeGreaterThanOrEqual(709);
    }

    // Exact Dijkstra reference check across all 420 ordered pairs
    const adj: Record<string, Array<{ to: string; cost: number }>> = {};
    for (const id of Object.keys(PIXEL_ROAD_NODES)) adj[id] = [];
    for (const [a, b] of PIXEL_ROAD_EDGES) {
      const na = PIXEL_ROAD_NODES[a];
      const nb = PIXEL_ROAD_NODES[b];
      const c = Math.hypot(nb.x - na.x, nb.y - na.y);
      adj[a].push({ to: b, cost: c });
      adj[b].push({ to: a, cost: c });
    }
    const dijkstraDist = (startNodeId: string, goalNodeId: string): number => {
      const dist = new Map<string, number>([[startNodeId, 0]]);
      const visited = new Set<string>();
      while (true) {
        let u = '';
        let best = Infinity;
        for (const [id, d] of dist) {
          if (!visited.has(id) && d < best) {
            best = d;
            u = id;
          }
        }
        if (!u || u === goalNodeId) return best;
        visited.add(u);
        for (const edge of adj[u] ?? []) {
          const nd = best + edge.cost;
          if (nd < (dist.get(edge.to) ?? Infinity)) {
            dist.set(edge.to, nd);
          }
        }
      }
    };

    for (const from of PIXEL_BUILDINGS) {
      for (const to of PIXEL_BUILDINGS) {
        if (from.id === to.id) continue;
        const route = findPixelMapRoute({ x: from.entranceX, y: from.entranceY }, to.id);
        const optimal = dijkstraDist(from.roadNodeId, to.roadNodeId);
        expect(route.totalPixelDist).toBeLessThanOrEqual(optimal + 2);
      }
    }
  });

  it('Case 005: projects all 25 GPS campus places inside walkable bounds (COE/IT & E1 never off-map) and resolves IT block searches cleanly', () => {
    // E1 (ECE) and COE (IT / AI-ML) must project directly onto their entrances, NOT y=0 forest
    const e1Px = worldToPixel(PLACES_BY_ID.E1.worldPos);
    const coePx = worldToPixel(PLACES_BY_ID.COE.worldPos);
    expect(e1Px.x).toBeCloseTo(666, 0);
    expect(e1Px.y).toBeCloseTo(126, 0);
    expect(coePx.x).toBeCloseTo(520, 0);
    expect(coePx.y).toBeCloseTo(236, 0);

    for (const place of CAMPUS_PLACES) {
      const pt = worldToPixel(place.worldPos);
      expect(isPositionBlocked(pt.x, pt.y, 4), `${place.id} landed in blocked area (${pt.x},${pt.y})`).toBe(false);
    }

    // Case 006: Even extreme GPS points anywhere within the 320m geofence must never land in the outer pine forest
    const edgeSamples = [
      { x: -250, z: -200 },
      { x: -200, z: 0 },
      { x: -150, z: -150 },
      { x: 0, z: -250 },
      { x: 200, z: 0 },
      { x: 0, z: 250 },
      { x: 200, z: 200 },
      { x: -200, z: 200 },
    ];
    for (const sample of edgeSamples) {
      const pt = worldToPixel(sample);
      expect(isPositionBlocked(pt.x, pt.y, 4), `Edge GPS (${sample.x},${sample.z}) landed in forest/wall (${pt.x},${pt.y})`).toBe(false);
    }

    const fuse = new Fuse(CAMPUS_PLACES, {
      keys: ['name', 'shortLabel', 'id', 'aliases', 'categoryLabel', 'description'],
      threshold: 0.34,
    });
    const topIt = fuse.search('IT block')[0]?.item;
    expect(['COE', 'CSE']).toContain(topIt?.id);
    expect(resolvePixelBuildingId('IT')).toBe('AIML');
    expect(resolvePixelBuildingId('TEMP')).toBe('PARKING');
  });
});

describe('Pixel System: Final Character Designs & Profile Converter', () => {
  it('exposes all 18 artist sprite sheet URLs (6 character looks x 3 outfit colors)', () => {
    expect(PIXEL_AVATAR_PRESETS).toHaveLength(6);
    expect(PIXEL_OUTFIT_TONES).toHaveLength(3);

    const urls: string[] = [];
    for (const preset of PIXEL_AVATAR_PRESETS) {
      for (const tone of PIXEL_OUTFIT_TONES) {
        urls.push(getSpriteSheetUrl(preset.id, tone.id));
      }
    }
    expect(urls).toHaveLength(18);
    expect(urls).toContain('/assets/sprites/boy_short_blue.png');
    expect(urls).toContain('/assets/sprites/boy_messy_green.png');
    expect(urls).toContain('/assets/sprites/boy_curtain_red.png');
    expect(urls).toContain('/assets/sprites/girl_long_red.png');
    expect(urls).toContain('/assets/sprites/girl_bob_green.png');
    expect(urls).toContain('/assets/sprites/girl_ponytail_blue.png');
  });

  it('converts profile to PixelCharacterConfig with explicit preset & tone support', () => {
    const config = profileToPixelConfig({
      pixelAvatarPreset: 'girl_ponytail',
      pixelOutfitTone: 'red',
      skinTone: '#E59866',
      hairStyle: 'ponytail',
      hairColor: '#5E3A24',
      topStyle: 'jacket',
      outfitColor: '#DC2626',
      hatStyle: 'cap',
      petSpecies: 'bunny',
      petName: 'Willow',
    });

    expect(config.avatarPreset).toBe('girl_ponytail');
    expect(config.outfitTone).toBe('red');
    expect(config.skinTone).toBe('#E59866');
    expect(config.hairStyle).toBe('ponytail');
    expect(config.shirtStyle).toBe('jacket');
    expect(config.shirtColor).toBe('#DC2626');
    expect(config.accessory).toBe('cap');
    expect(config.petSpecies).toBe('bunny');
    expect(config.petName).toBe('Willow');
  });

  it('handles empty profile gracefully', () => {
    const config = profileToPixelConfig({});
    expect(config.avatarPreset).toBe('boy_short');
    expect(config.outfitTone).toBe('blue');
    expect(config.skinTone).toBe('#F4C29F');
    expect(config.hairStyle).toBe('messy');
    expect(config.petSpecies).toBe('dog');
  });
});

describe('Pixel System: Sprite Generation', () => {
  it('renders character frames across all 4 directions', () => {
    if (typeof document !== 'undefined') {
      const directions = ['down', 'up', 'left', 'right'] as const;
      directions.forEach((dir) => {
        const canvas = PixelSpriteGenerator.renderFrame(
          DEFAULT_PIXEL_CONFIG,
          dir,
          'walk',
          1
        );
        expect(canvas.width).toBe(32);
        expect(canvas.height).toBe(32);
      });
    }
  });

  it('renders pet frames across species and states', () => {
    if (typeof document !== 'undefined') {
      const speciesList = ['dog', 'cat', 'bunny'] as const;
      speciesList.forEach((sp) => {
        const canvas = PixelPetGenerator.renderPetFrame(sp, 'down', 'walk', 0);
        expect(canvas.width).toBe(24);
        expect(canvas.height).toBe(24);
      });
    }
  });
});

describe('Case 001: Onboarding Modal 2D/3D Studio Guard', () => {
  it('suppresses 3D studio stages in AuthAndOnboardingModal when 2D PixelCustomizationStudio owns them', () => {
    expect(shouldRenderOnboardingModal('auth', true)).toBe(true);
    expect(shouldRenderOnboardingModal('onboarding-avatar', true)).toBe(false);
    expect(shouldRenderOnboardingModal('onboarding-pet', true)).toBe(false);
    expect(shouldRenderOnboardingModal('explore', true)).toBe(false);
  });

  it('allows AuthAndOnboardingModal studio stages in 3D mode', () => {
    expect(shouldRenderOnboardingModal('auth', false)).toBe(true);
    expect(shouldRenderOnboardingModal('onboarding-avatar', false)).toBe(true);
    expect(shouldRenderOnboardingModal('onboarding-pet', false)).toBe(true);
    expect(shouldRenderOnboardingModal('walk', false)).toBe(false);
  });
});

describe('Case 003: Full-Bleed Responsive Cover-Fit Zoom (Zero Green Void)', () => {
  it('never leaves empty margins on ultrawide, laptop, projector, or mobile viewports even when zoomed out', () => {
    const viewports = [
      { name: 'laptop-1920x900', w: 1920, h: 900 },
      { name: 'laptop-1440x900', w: 1440, h: 900 },
      { name: 'projector-1280x720', w: 1280, h: 720 },
      { name: 'mobile-390x844', w: 390, h: 844 },
      { name: 'mobile-360x740', w: 360, h: 740 },
      { name: 'mobile-320x568', w: 320, h: 568 },
      { name: 'mobile-landscape-844x390', w: 844, h: 390 },
    ];

    for (const vp of viewports) {
      const minZoom = computeMinCoverZoom(vp.w, vp.h);
      const initZoom = computeInitialMapZoom(vp.w, vp.h);
      expect(initZoom).toBeGreaterThanOrEqual(minZoom);

      // Even if caller requests zoom 0.2 or pans to extreme corners, map must cover 100% of screen
      for (const testCam of [
        { x: 0, y: 0 },
        { x: WORLD_MAP_WIDTH, y: WORLD_MAP_HEIGHT },
        { x: WORLD_MAP_WIDTH / 2, y: WORLD_MAP_HEIGHT / 2 },
      ]) {
        const res = computeClampedWorldPosition(vp.w, vp.h, testCam.x, testCam.y, 0.2);
        expect(res.effectiveZoom).toBeGreaterThanOrEqual(minZoom);
        expect(res.x).toBeLessThanOrEqual(0);
        expect(res.y).toBeLessThanOrEqual(0);
        expect(res.x + WORLD_MAP_WIDTH * res.effectiveZoom).toBeGreaterThanOrEqual(vp.w - 1);
        expect(res.y + WORLD_MAP_HEIGHT * res.effectiveZoom).toBeGreaterThanOrEqual(vp.h - 1);
      }
    }
  });
});
