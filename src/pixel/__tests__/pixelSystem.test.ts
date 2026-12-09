import { describe, expect, it } from 'vitest';
import { CAMPUS_PLACES } from '../../data/campusPlaces';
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
  isPositionBlocked,
  PIXEL_BUILDINGS,
  pixelToWorld,
  resolvePixelBuildingId,
  TILE_SIZE,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_WIDTH,
  worldToTile,
} from '../pixelTilemap';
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
