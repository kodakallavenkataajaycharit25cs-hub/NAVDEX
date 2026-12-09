import { PLACES_BY_ID } from '../data/campusPlaces';
import { WorldXZ } from '../navigation/projection';
import { PIXEL_BUILDINGS_BY_ID, WORLD_MAP_HEIGHT, WORLD_MAP_WIDTH } from './pixelTilemap';

// Only pair landmarks whose IDs directly match in both datasets.
const anchors = ['GATE', 'ARC', 'PU', 'ADM', 'CSE', 'GAL', 'ME', 'MBA', 'AUDI'].map(id => ({
  world: PLACES_BY_ID[id].worldPos,
  pixel: PIXEL_BUILDINGS_BY_ID[id],
}));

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
    x: Math.min(WORLD_MAP_WIDTH, Math.max(0, base.x + dx / weights)),
    y: Math.min(WORLD_MAP_HEIGHT, Math.max(0, base.y + dy / weights)),
  };
}
