import { PLACES_BY_ID } from '../data/campusPlaces';
import { WorldXZ } from '../navigation/projection';
import { PIXEL_BUILDINGS_BY_ID } from './pixelTilemap';

// Case 005: Pair all geographically aligned GPS landmarks to their 2D map entrances so
// north-west tech blocks (E1/ECE, COE/IT/AIML, CSE) and south-west wings (LIB/NB, SIC, S1)
// never extrapolate off the map into the outer forest border.
const ANCHOR_PAIRS: Array<[string, string]> = [
  ['GATE', 'GATE'],
  ['ARC', 'ARC'],
  ['PU', 'PU'],
  ['ADM', 'ADM'],
  ['E1', 'ECE'],
  ['COE', 'AIML'],
  ['CSE', 'CSE'],
  ['LIB', 'NB'],
  ['SIC', 'FIRST_GRADE'],
  ['S1', 'ARCH_STUDIO'],
  ['AUDI', 'AUDI'],
  ['GAL', 'GAL'],
  ['ME', 'ME'],
  ['MBA', 'MBA'],
  ['TEMP', 'PARKING'],
];

const anchors = ANCHOR_PAIRS.map(([gpsId, pixelId]) => ({
  world: PLACES_BY_ID[gpsId].worldPos,
  pixel: PIXEL_BUILDINGS_BY_ID[pixelId],
}));

// Keep projected GPS coordinates within the walkable campus interior (inside the forest cliffs)
const CAMPUS_MIN_X = 114;
const CAMPUS_MAX_X = 1260;
const CAMPUS_MIN_Y = 92;
const CAMPUS_MAX_Y = 1020;

function affinePixel(world: WorldXZ) {
  const [a, b, c] = anchors;
  const bx = b.world.x - a.world.x, bz = b.world.z - a.world.z;
  const cx = c.world.x - a.world.x, cz = c.world.z - a.world.z;
  const dx = world.x - a.world.x, dz = world.z - a.world.z;
  const determinant = bx * cz - bz * cx;
  const u = (dx * cz - dz * cx) / determinant;
  const v = (bx * dz - bz * dx) / determinant;
  return {
    x: a.pixel.entranceX + u * (b.pixel.entranceX - a.pixel.entranceX) + v * (c.pixel.entranceX - a.pixel.entranceX),
    y: a.pixel.entranceY + u * (b.pixel.entranceY - a.pixel.entranceY) + v * (c.pixel.entranceY - a.pixel.entranceY),
  };
}

// Correct the affine projection for local distortions in the illustrated map.
const corrections = anchors.map(({ world, pixel }) => {
  const projected = affinePixel(world);
  return { world, dx: pixel.entranceX - projected.x, dy: pixel.entranceY - projected.y };
});

export function worldToPixel(world: WorldXZ) {
  const base = affinePixel(world);
  let dx = 0, dy = 0, weights = 0;
  for (const anchor of corrections) {
    const squaredDistance = (world.x - anchor.world.x) ** 2 + (world.z - anchor.world.z) ** 2;
    const weight = 1 / Math.max(0.000001, squaredDistance);
    dx += weight * anchor.dx;
    dy += weight * anchor.dy;
    weights += weight;
  }
  return {
    x: Math.min(CAMPUS_MAX_X, Math.max(CAMPUS_MIN_X, base.x + dx / weights)),
    y: Math.min(CAMPUS_MAX_Y, Math.max(CAMPUS_MIN_Y, base.y + dy / weights)),
  };
}
