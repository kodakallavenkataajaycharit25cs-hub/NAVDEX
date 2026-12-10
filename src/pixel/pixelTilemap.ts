export const TILE_SIZE = 16;

// Final World Design 2x map logical dimensions (public/assets/campus-world-map.webp is 2896x2172 @2x)
export const WORLD_MAP_WIDTH = 1448;
export const WORLD_MAP_HEIGHT = 1086;
export const WORLD_MAP_IMAGE_URL = '/assets/campus-world-map.webp';
export const MAX_MAP_ZOOM = 2.8;

// Case 003: Enforce cover-fit minimum zoom so empty background margins never appear around the map on laptop or mobile
export function computeMinCoverZoom(
  screenW: number,
  screenH: number,
  mapW = WORLD_MAP_WIDTH,
  mapH = WORLD_MAP_HEIGHT
): number {
  if (screenW <= 0 || screenH <= 0) return 1;
  return Math.max(screenW / mapW, screenH / mapH);
}

// Case 003: Responsive default zoom — enlarged full-bleed on laptop, crisp fit on mobile portrait & landscape
export function computeInitialMapZoom(
  screenW: number,
  screenH: number,
  mapW = WORLD_MAP_WIDTH,
  mapH = WORLD_MAP_HEIGHT
): number {
  const minCover = computeMinCoverZoom(screenW, screenH, mapW, mapH);
  if (screenW < 640) {
    return Math.min(MAX_MAP_ZOOM, Math.max(minCover, 1.05));
  }
  if (screenH < 500) {
    // Mobile landscape: keep enough vertical context visible above/below HUD
    return Math.min(MAX_MAP_ZOOM, Math.max(minCover, 0.95));
  }
  return Math.min(MAX_MAP_ZOOM, Math.max(minCover * 1.05, 1.35));
}

// Case 003: Clamp world container translation and zoom so map always covers 100% of the viewport
export function computeClampedWorldPosition(
  screenW: number,
  screenH: number,
  camX: number,
  camY: number,
  zoom: number,
  mapW = WORLD_MAP_WIDTH,
  mapH = WORLD_MAP_HEIGHT
): { x: number; y: number; effectiveZoom: number } {
  const minZoom = computeMinCoverZoom(screenW, screenH, mapW, mapH);
  const effectiveZoom = Math.min(MAX_MAP_ZOOM, Math.max(minZoom, zoom));
  const mapScaledW = mapW * effectiveZoom;
  const mapScaledH = mapH * effectiveZoom;
  const rawX = screenW / 2 - camX * effectiveZoom;
  const rawY = screenH / 2 - camY * effectiveZoom;
  const x = Math.min(0, Math.max(screenW - mapScaledW, rawX));
  const y = Math.min(0, Math.max(screenH - mapScaledH, rawY));
  return { x: Math.round(x), y: Math.round(y), effectiveZoom };
}

export const MAP_WIDTH_TILES = Math.ceil(WORLD_MAP_WIDTH / TILE_SIZE);
export const MAP_HEIGHT_TILES = Math.ceil(WORLD_MAP_HEIGHT / TILE_SIZE);

export const CAMPUS_TILE_ORIGIN_X = 57;
export const CAMPUS_TILE_ORIGIN_Y = 7;
export const METRES_PER_TILE = 2.0;

export function worldToTile(worldX: number, worldZ: number): { tx: number; ty: number; px: number; py: number } {
  const tx = Math.round(worldX / METRES_PER_TILE) + CAMPUS_TILE_ORIGIN_X;
  const ty = Math.round(worldZ / METRES_PER_TILE) + CAMPUS_TILE_ORIGIN_Y;
  return {
    tx,
    ty,
    px: tx * TILE_SIZE,
    py: ty * TILE_SIZE,
  };
}

export function pixelToWorld(px: number, py: number): { x: number; z: number } {
  const tx = px / TILE_SIZE;
  const ty = py / TILE_SIZE;
  const x = (tx - CAMPUS_TILE_ORIGIN_X) * METRES_PER_TILE;
  const z = (ty - CAMPUS_TILE_ORIGIN_Y) * METRES_PER_TILE;
  return { x, z };
}

export interface PixelBuildingDef {
  id: string;
  name: string;
  shortLabel: string;
  category: 'engineering' | 'academic' | 'hostel' | 'admin' | 'sports' | 'facility';
  tagline: string;
  /** Exact pixel bounding box on campus-world-map.jpg (1424 x 1105) */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Exact walkable yellow-road entrance point in pixels */
  entranceX: number;
  entranceY: number;
  /** Nearest road-graph node ID for zero-clipping A* navigation */
  roadNodeId: string;
  /** Accent roof/category color matching DESIGN.md tokens */
  color: string;
  /** Tile-space convenience accessors */
  tx: number;
  ty: number;
  wTiles: number;
  hTiles: number;
  entranceTx: number;
  entranceTy: number;
}

export interface CollisionBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

interface RawBuildingDef {
  id: string;
  name: string;
  shortLabel: string;
  category: PixelBuildingDef['category'];
  tagline: string;
  x: number;
  y: number;
  w: number;
  h: number;
  entranceX: number;
  entranceY: number;
  roadNodeId: string;
  color: string;
}

const RAW_PIXEL_BUILDINGS: RawBuildingDef[] = [
  {
    id: 'GATE',
    name: 'Main Gate',
    shortLabel: 'Main Gate',
    category: 'admin',
    tagline: 'Campus entrance arch & welcome avenue',
    x: 876,
    y: 30,
    w: 108,
    h: 62,
    entranceX: 948,
    entranceY: 94,
    roadNodeId: 'N_GATE',
    color: '#FFC9B0',
  },
  {
    id: 'ADM',
    name: 'Admin Block',
    shortLabel: 'Admin',
    category: 'admin',
    tagline: 'Central administration, admissions & campus office',
    x: 690,
    y: 80,
    w: 244,
    h: 114,
    entranceX: 956,
    entranceY: 152,
    roadNodeId: 'N_ADM_EAST',
    color: '#FFC9B0',
  },
  {
    id: 'CANTEEN',
    name: 'Campus Canteen',
    shortLabel: 'Canteen',
    category: 'facility',
    tagline: 'Main campus café, filter coffee, snacks & student dining',
    x: 992,
    y: 86,
    w: 146,
    h: 72,
    entranceX: 956,
    entranceY: 128,
    roadNodeId: 'N_CANTEEN_W',
    color: '#FFE59A',
  },
  {
    id: 'BASKETBALL',
    name: 'Basketball Court',
    shortLabel: 'Basketball',
    category: 'sports',
    tagline: 'Outdoor full-court campus basketball arena',
    x: 984,
    y: 162,
    w: 156,
    h: 192,
    entranceX: 956,
    entranceY: 260,
    roadNodeId: 'N_BBALL_W',
    color: '#B7E8D2',
  },
  {
    id: 'G_HOSTEL',
    name: 'Girls Hostel',
    shortLabel: 'G. Hostel',
    category: 'hostel',
    tagline: 'North-west women’s residence wing',
    x: 372,
    y: 84,
    w: 120,
    h: 64,
    entranceX: 432,
    entranceY: 236,
    roadNodeId: 'N_GH_SOUTH',
    color: '#C9BFFF',
  },
  {
    id: 'ECE',
    name: 'ECE Block',
    shortLabel: 'ECE',
    category: 'engineering',
    tagline: 'Electronics & Communication Engineering labs',
    x: 510,
    y: 92,
    w: 138,
    h: 64,
    entranceX: 666,
    entranceY: 126,
    roadNodeId: 'N_ECE_EAST',
    color: '#BFE0FF',
  },
  {
    id: 'CSE',
    name: 'CSE Block',
    shortLabel: 'CSE',
    category: 'engineering',
    tagline: 'Computer Science & Software Engineering labs',
    x: 378,
    y: 156,
    w: 238,
    h: 66,
    entranceX: 496,
    entranceY: 236,
    roadNodeId: 'N_CSE_SOUTH',
    color: '#BFE0FF',
  },
  {
    id: 'BOYS_HOSTEL',
    name: 'Boys Hostel',
    shortLabel: 'B. Hostel',
    category: 'hostel',
    tagline: 'West campus student residence & common rooms',
    x: 348,
    y: 254,
    w: 58,
    h: 218,
    entranceX: 424,
    entranceY: 312,
    roadNodeId: 'N_BH_MID_E',
    color: '#C9BFFF',
  },
  {
    id: 'AIML',
    name: 'AI/ML & IT Block',
    shortLabel: 'AI/ML · IT',
    category: 'engineering',
    tagline: 'AI/ML, Information Technology & Software Engineering studios',
    x: 444,
    y: 252,
    w: 154,
    h: 60,
    entranceX: 520,
    entranceY: 236,
    roadNodeId: 'N_AIML_NORTH',
    color: '#BFE0FF',
  },
  {
    id: 'ARC',
    name: 'Architecture Block',
    shortLabel: 'Architecture',
    category: 'engineering',
    tagline: 'School of Architecture drafting halls & design labs',
    x: 444,
    y: 334,
    w: 156,
    h: 60,
    entranceX: 424,
    entranceY: 368,
    roadNodeId: 'N_ARC_WEST',
    color: '#BFE0FF',
  },
  {
    id: 'FIRST_GRADE',
    name: 'First Grade College',
    shortLabel: 'First Grade Clg',
    category: 'academic',
    tagline: 'First Grade undergraduate classrooms & faculty wing',
    x: 444,
    y: 418,
    w: 156,
    h: 60,
    entranceX: 520,
    entranceY: 492,
    roadNodeId: 'N_FG_SOUTH',
    color: '#C9BFFF',
  },
  {
    id: 'NB',
    name: 'New Block (NB)',
    shortLabel: 'NB',
    category: 'academic',
    tagline: 'New Academic Block, library suites & lecture halls',
    x: 626,
    y: 254,
    w: 62,
    h: 234,
    entranceX: 612,
    entranceY: 370,
    roadNodeId: 'N_NB_WEST',
    color: '#C9BFFF',
  },
  {
    id: 'GAL',
    name: 'Gallery & Amphitheatre',
    shortLabel: 'Gallery',
    category: 'academic',
    tagline: 'Open-air circular amphitheatre & landscaped court',
    x: 692,
    y: 198,
    w: 248,
    h: 318,
    entranceX: 1018,
    entranceY: 360,
    roadNodeId: 'N_EAST_N',
    color: '#C9BFFF',
  },
  {
    id: 'ARCH_STUDIO',
    name: 'Architecture Courtyard',
    shortLabel: 'Arch Studio',
    category: 'academic',
    tagline: 'Architecture design studios, model workshop & courtyard',
    x: 390,
    y: 502,
    w: 224,
    h: 226,
    entranceX: 500,
    entranceY: 746,
    roadNodeId: 'N_AS_SOUTH',
    color: '#C9BFFF',
  },
  {
    id: 'AUDI',
    name: 'Auditorium',
    shortLabel: 'Auditorium',
    category: 'academic',
    tagline: 'Main auditorium, stage hall & courtyard lawn',
    x: 650,
    y: 538,
    w: 308,
    h: 190,
    entranceX: 780,
    entranceY: 746,
    roadNodeId: 'N_AUDI_SOUTH',
    color: '#C9BFFF',
  },
  {
    id: 'ME',
    name: 'Mech Block',
    shortLabel: 'Mech',
    category: 'engineering',
    tagline: 'Mechanical Engineering workshops & CAD labs',
    x: 1086,
    y: 368,
    w: 88,
    h: 144,
    entranceX: 1018,
    entranceY: 438,
    roadNodeId: 'N_ME_WEST',
    color: '#BFE0FF',
  },
  {
    id: 'MBA',
    name: 'MBA Block',
    shortLabel: 'MBA',
    category: 'academic',
    tagline: 'School of Management & seminar halls',
    x: 1086,
    y: 512,
    w: 92,
    h: 218,
    entranceX: 1018,
    entranceY: 618,
    roadNodeId: 'N_MBA_WEST',
    color: '#C9BFFF',
  },
  {
    id: 'PU',
    name: 'PU Block',
    shortLabel: 'PU',
    category: 'academic',
    tagline: 'Pre-University wing & science classrooms',
    x: 1086,
    y: 730,
    w: 86,
    h: 184,
    entranceX: 1018,
    entranceY: 820,
    roadNodeId: 'N_PU_WEST',
    color: '#C9BFFF',
  },
  {
    id: 'CRICKET',
    name: 'Cricket Ground',
    shortLabel: 'Cricket',
    category: 'sports',
    tagline: 'Campus cricket pitch, nets & pavilion',
    x: 114,
    y: 768,
    w: 342,
    h: 274,
    entranceX: 372,
    entranceY: 746,
    roadNodeId: 'N_AS_SW',
    color: '#B7E8D2',
  },
  {
    id: 'FOOTBALL',
    name: 'Football Field',
    shortLabel: 'Football',
    category: 'sports',
    tagline: 'Full-size green turf football pitch',
    x: 458,
    y: 764,
    w: 192,
    h: 286,
    entranceX: 554,
    entranceY: 746,
    roadNodeId: 'N_FB_NORTH',
    color: '#B7E8D2',
  },
  {
    id: 'PARKING',
    name: 'Campus Parking',
    shortLabel: 'Parking',
    category: 'facility',
    tagline: 'Student & visitor parking bay',
    x: 774,
    y: 762,
    w: 222,
    h: 192,
    entranceX: 884,
    entranceY: 746,
    roadNodeId: 'N_PARK_NORTH',
    color: '#FFE59A',
  },
];

export const PIXEL_BUILDINGS: PixelBuildingDef[] = RAW_PIXEL_BUILDINGS.map((b) => ({
  ...b,
  tx: Math.round(b.x / TILE_SIZE),
  ty: Math.round(b.y / TILE_SIZE),
  wTiles: Math.max(1, Math.round(b.w / TILE_SIZE)),
  hTiles: Math.max(1, Math.round(b.h / TILE_SIZE)),
  entranceTx: Math.round(b.entranceX / TILE_SIZE),
  entranceTy: Math.round(b.entranceY / TILE_SIZE),
}));

export const PIXEL_BUILDINGS_BY_ID: Record<string, PixelBuildingDef> = Object.fromEntries(
  PIXEL_BUILDINGS.map((b) => [b.id, b])
);

/**
 * Maps any global CAMPUS_PLACES ID or legacy pixel ID onto the 21 buildings of campus-world-map.webp.
 * Preserves geographic quadrant consistency between GPS coordinates and the 2D campus map.
 */
const BUILDING_ALIAS_MAP: Record<string, string> = {
  GATE: 'GATE',
  ADM: 'ADM',
  CANTEEN: 'CANTEEN',
  C1: 'CANTEEN',
  C2: 'CANTEEN',
  C3: 'CANTEEN',
  BASKETBALL: 'BASKETBALL',
  G_HOSTEL: 'G_HOSTEL',
  ECE: 'ECE',
  E1: 'ECE',
  CSE: 'CSE',
  IT: 'AIML',
  IT_BLOCK: 'AIML',
  ISE: 'AIML',
  COE: 'AIML',
  CYBER: 'AIML',
  BOYS_HOSTEL: 'BOYS_HOSTEL',
  HOSTEL: 'BOYS_HOSTEL',
  AIML: 'AIML',
  ARC: 'ARC',
  FIRST_GRADE: 'FIRST_GRADE',
  EVENING_CLG: 'FIRST_GRADE',
  CIVIL: 'FIRST_GRADE',
  SIC: 'FIRST_GRADE',
  NB: 'NB',
  LIB: 'NB',
  GAL: 'GAL',
  AT: 'GAL',
  PIV: 'GAL',
  ARCH_STUDIO: 'ARCH_STUDIO',
  SCHOOL: 'ARCH_STUDIO',
  S1: 'ARCH_STUDIO',
  AUDI: 'AUDI',
  J3: 'AUDI',
  ME: 'ME',
  X1: 'ME',
  MBA: 'MBA',
  PU: 'PU',
  J1: 'PU',
  J2: 'PU',
  CRICKET: 'CRICKET',
  GROUND: 'CRICKET',
  FOOTBALL: 'FOOTBALL',
  PARKING: 'PARKING',
  TEMP: 'PARKING',
  T1: 'PARKING',
};

export function resolvePixelBuildingId(placeId: string | null | undefined): string | null {
  if (!placeId) return null;
  if (PIXEL_BUILDINGS_BY_ID[placeId]) return placeId;
  return BUILDING_ALIAS_MAP[placeId] ?? null;
}

export function getPixelBuilding(placeId: string | null | undefined): PixelBuildingDef | null {
  const resolved = resolvePixelBuildingId(placeId);
  return resolved ? PIXEL_BUILDINGS_BY_ID[resolved] ?? null : null;
}

// =========================================================================
// Exact Yellow-Road Graph on campus-world-map.webp (1448 x 1086 logical)
// Includes the North Main Gate Avenue (GATE <-> ADM <-> ECE/CSE/AIML/IT)
// and west academic cross-lanes so A* always computes the true shortest path.
// =========================================================================

export interface PixelRoadNode {
  id: string;
  x: number;
  y: number;
}

export const PIXEL_ROAD_NODES: Record<string, PixelRoadNode> = {
  // Case 004: North Main Gate Avenue directly links Main Gate to ECE/CSE/AIML/IT, contouring cleanly above Admin's facade
  N_GATE:       { id: 'N_GATE',       x: 948,  y: 94  },
  N_ADM_NE:     { id: 'N_ADM_NE',     x: 846,  y: 92  },
  N_ADM_NORTH:  { id: 'N_ADM_NORTH',  x: 800,  y: 78  },
  N_ADM_NW:     { id: 'N_ADM_NW',     x: 754,  y: 92  },
  N_NW_CORNER:  { id: 'N_NW_CORNER',  x: 666,  y: 92  },

  N_CANTEEN_NW: { id: 'N_CANTEEN_NW', x: 956,  y: 104 },
  N_CANTEEN_W:  { id: 'N_CANTEEN_W',  x: 956,  y: 128 },
  N_ADM_EAST:   { id: 'N_ADM_EAST',   x: 956,  y: 152 },
  N_BBALL_W:    { id: 'N_BBALL_W',    x: 956,  y: 260 },
  N_BBALL_SW:   { id: 'N_BBALL_SW',   x: 956,  y: 354 },
  N_EAST_N:     { id: 'N_EAST_N',     x: 1018, y: 360 },
  N_ME_WEST:    { id: 'N_ME_WEST',    x: 1018, y: 438 },
  N_AUDI_NE:    { id: 'N_AUDI_NE',    x: 1018, y: 526 },
  N_MBA_WEST:   { id: 'N_MBA_WEST',   x: 1018, y: 618 },
  N_EAST_BOT:   { id: 'N_EAST_BOT',   x: 1018, y: 746 },
  N_PU_WEST:    { id: 'N_PU_WEST',    x: 1018, y: 820 },
  N_EAST_SW:    { id: 'N_EAST_SW',    x: 1018, y: 960 },

  N_FAR_SE:     { id: 'N_FAR_SE',     x: 1236, y: 960 },
  N_FAR_MID:    { id: 'N_FAR_MID',    x: 1236, y: 600 },
  N_FAR_NE:     { id: 'N_FAR_NE',     x: 1236, y: 248 },
  N_CANTEEN_SE: { id: 'N_CANTEEN_SE', x: 1152, y: 248 },
  N_CANTEEN_NE: { id: 'N_CANTEEN_NE', x: 1152, y: 118 },
  N_BBALL_SE:   { id: 'N_BBALL_SE',   x: 1152, y: 356 },

  N_ECE_EAST:   { id: 'N_ECE_EAST',   x: 666,  y: 126 },
  N_CSE_EAST:   { id: 'N_CSE_EAST',   x: 666,  y: 236 },
  N_NB_NORTH:   { id: 'N_NB_NORTH',   x: 612,  y: 236 },
  N_AIML_NORTH: { id: 'N_AIML_NORTH', x: 520,  y: 236 },
  N_CSE_SOUTH:  { id: 'N_CSE_SOUTH',  x: 496,  y: 236 },
  N_GH_SOUTH:   { id: 'N_GH_SOUTH',   x: 432,  y: 236 },
  N_BH_EAST:    { id: 'N_BH_EAST',    x: 424,  y: 236 },
  N_BH_MID_E:   { id: 'N_BH_MID_E',   x: 424,  y: 312 },
  N_LANE1_W:    { id: 'N_LANE1_W',    x: 424,  y: 323 },
  N_LANE1_E:    { id: 'N_LANE1_E',    x: 612,  y: 323 },
  N_ARC_WEST:   { id: 'N_ARC_WEST',   x: 424,  y: 368 },
  N_LANE2_W:    { id: 'N_LANE2_W',    x: 424,  y: 406 },
  N_LANE2_E:    { id: 'N_LANE2_E',    x: 612,  y: 406 },
  N_BH_SE:      { id: 'N_BH_SE',      x: 424,  y: 492 },
  N_FG_SOUTH:   { id: 'N_FG_SOUTH',   x: 520,  y: 492 },
  N_NB_WEST:    { id: 'N_NB_WEST',    x: 612,  y: 370 },
  N_NB_SW:      { id: 'N_NB_SW',      x: 612,  y: 492 },
  N_AS_NW:      { id: 'N_AS_NW',      x: 372,  y: 492 },
  N_AS_SW:      { id: 'N_AS_SW',      x: 372,  y: 746 },
  N_AS_NE:      { id: 'N_AS_NE',      x: 632,  y: 492 },
  N_AUDI_NW:    { id: 'N_AUDI_NW',    x: 632,  y: 526 },
  N_AS_SE:      { id: 'N_AS_SE',      x: 632,  y: 746 },

  N_AS_SOUTH:   { id: 'N_AS_SOUTH',   x: 500,  y: 746 },
  N_FB_NORTH:   { id: 'N_FB_NORTH',   x: 554,  y: 746 },
  N_AUDI_SOUTH: { id: 'N_AUDI_SOUTH', x: 780,  y: 746 },
  N_PARK_NORTH: { id: 'N_PARK_NORTH', x: 884,  y: 746 },
};

export const PIXEL_ROAD_EDGES: Array<[string, string]> = [
  // Case 004: Direct North Main Gate Avenue (shortest path between West Tech Wing & Main Gate)
  ['N_GATE', 'N_ADM_NE'],
  ['N_ADM_NE', 'N_ADM_NORTH'],
  ['N_ADM_NORTH', 'N_ADM_NW'],
  ['N_ADM_NW', 'N_NW_CORNER'],
  ['N_NW_CORNER', 'N_ECE_EAST'],

  // Main Gate -> Canteen / Basketball / East Spine
  ['N_GATE', 'N_CANTEEN_NW'],
  ['N_CANTEEN_NW', 'N_CANTEEN_W'],
  ['N_CANTEEN_W', 'N_ADM_EAST'],
  ['N_ADM_EAST', 'N_BBALL_W'],
  ['N_BBALL_W', 'N_BBALL_SW'],
  ['N_BBALL_SW', 'N_EAST_N'],
  ['N_EAST_N', 'N_BBALL_SE'],
  ['N_BBALL_SE', 'N_CANTEEN_SE'],
  ['N_CANTEEN_SE', 'N_CANTEEN_NE'],
  ['N_CANTEEN_SE', 'N_FAR_NE'],

  // Central-East Main Avenue (straight x = 1018)
  ['N_EAST_N', 'N_ME_WEST'],
  ['N_ME_WEST', 'N_AUDI_NE'],
  ['N_AUDI_NE', 'N_MBA_WEST'],
  ['N_MBA_WEST', 'N_EAST_BOT'],
  ['N_EAST_BOT', 'N_PU_WEST'],
  ['N_PU_WEST', 'N_EAST_SW'],
  ['N_EAST_SW', 'N_FAR_SE'],

  // Far-East Scenic Loop (east of Mech / MBA / PU)
  ['N_FAR_NE', 'N_FAR_MID'],
  ['N_FAR_MID', 'N_FAR_SE'],

  // Central East-West Connector (between Gallery & Auditorium)
  ['N_AUDI_NW', 'N_AUDI_NE'],

  // South Main Avenue (Cricket -> Football -> Arch Studio -> Audi -> Parking -> East)
  ['N_AS_SW', 'N_AS_SOUTH'],
  ['N_AS_SOUTH', 'N_FB_NORTH'],
  ['N_FB_NORTH', 'N_AS_SE'],
  ['N_AS_SE', 'N_AUDI_SOUTH'],
  ['N_AUDI_SOUTH', 'N_PARK_NORTH'],
  ['N_PARK_NORTH', 'N_EAST_BOT'],

  // West & North-West Academic Grid + Direct Cross Lanes between AIML / Architecture / First Grade
  ['N_ECE_EAST', 'N_CSE_EAST'],
  ['N_CSE_EAST', 'N_NB_NORTH'],
  ['N_NB_NORTH', 'N_AIML_NORTH'],
  ['N_AIML_NORTH', 'N_CSE_SOUTH'],
  ['N_CSE_SOUTH', 'N_GH_SOUTH'],
  ['N_GH_SOUTH', 'N_BH_EAST'],
  ['N_BH_EAST', 'N_BH_MID_E'],
  ['N_BH_MID_E', 'N_LANE1_W'],
  ['N_LANE1_W', 'N_ARC_WEST'],
  ['N_ARC_WEST', 'N_LANE2_W'],
  ['N_LANE2_W', 'N_BH_SE'],
  ['N_LANE1_W', 'N_LANE1_E'],
  ['N_LANE2_W', 'N_LANE2_E'],
  ['N_NB_NORTH', 'N_LANE1_E'],
  ['N_LANE1_E', 'N_NB_WEST'],
  ['N_NB_WEST', 'N_LANE2_E'],
  ['N_LANE2_E', 'N_NB_SW'],
  ['N_AS_NW', 'N_BH_SE'],
  ['N_AS_NW', 'N_AS_SW'],
  ['N_BH_SE', 'N_FG_SOUTH'],
  ['N_FG_SOUTH', 'N_NB_SW'],
  ['N_NB_SW', 'N_AS_NE'],
  ['N_AS_NE', 'N_AUDI_NW'],
  ['N_AUDI_NW', 'N_AS_SE'],
];

const ADJACENCY: Record<string, Array<{ to: string; cost: number }>> = {};
for (const id of Object.keys(PIXEL_ROAD_NODES)) {
  ADJACENCY[id] = [];
}
for (const [a, b] of PIXEL_ROAD_EDGES) {
  const na = PIXEL_ROAD_NODES[a];
  const nb = PIXEL_ROAD_NODES[b];
  if (!na || !nb) continue;
  const dist = Math.hypot(nb.x - na.x, nb.y - na.y);
  ADJACENCY[a].push({ to: b, cost: dist });
  ADJACENCY[b].push({ to: a, cost: dist });
}

export function findNearestRoadNode(px: number, py: number): PixelRoadNode {
  let best: PixelRoadNode = PIXEL_ROAD_NODES.N_GATE;
  let bestDist = Infinity;
  for (const node of Object.values(PIXEL_ROAD_NODES)) {
    const d = Math.hypot(node.x - px, node.y - py);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/**
 * Case 006: Projects any pixel coordinate (e.g. a drifted/edge GPS reading) onto the nearest
 * point along the walkable yellow-road network so the character never renders in the pine forest
 * or inside a solid building footprint.
 */
export function snapPixelToNearestRoad(px: number, py: number): { x: number; y: number } {
  let bestX = PIXEL_ROAD_NODES.N_GATE.x;
  let bestY = PIXEL_ROAD_NODES.N_GATE.y;
  let bestDist = Infinity;

  for (const [a, b] of PIXEL_ROAD_EDGES) {
    const na = PIXEL_ROAD_NODES[a];
    const nb = PIXEL_ROAD_NODES[b];
    if (!na || !nb) continue;
    const proj = projectPointToSegment(px, py, na.x, na.y, nb.x, nb.y);
    if (proj.dist < bestDist) {
      bestDist = proj.dist;
      bestX = proj.x;
      bestY = proj.y;
    }
  }
  return { x: bestX, y: bestY };
}

export interface PixelRouteResult {
  ok: boolean;
  waypoints: Array<{ x: number; y: number }>;
  totalPixelDist: number;
  distanceM: number;
  estimatedMinutes: number;
}

function projectPointToSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; dist: number; t: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq > 1e-6 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq)) : 0;
  const x = ax + abx * t;
  const y = ay + aby * t;
  return { x, y, dist: Math.hypot(px - x, py - y), t };
}

function segmentCrossesSolidBuilding(ax: number, ay: number, bx: number, by: number): boolean {
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(2, Math.ceil(dist / 8));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = ax + (bx - ax) * t;
    const sy = ay + (by - ay) * t;
    for (const b of PIXEL_BUILDINGS) {
      if (b.id === 'GATE') continue;
      const topInset = b.id === 'ADM' ? 24 : 4;
      if (sx > b.x + 4 && sx < b.x + b.w - 4 && sy > b.y + topInset && sy < b.y + b.h - 4) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Pure-TS Multi-Source A* shortest-path finder with road-edge projection along campus-world-map.webp.
 * Projects startPx onto the nearest unobstructed road edge and seeds A* with both endpoints so the
 * returned route is mathematically optimal (matches Dijkstra) with zero backtracking or wall-clipping.
 */
export function findPixelMapRoute(
  startPx: { x: number; y: number },
  destId: string
): PixelRouteResult {
  const destBuilding = getPixelBuilding(destId);
  if (!destBuilding) {
    return { ok: false, waypoints: [], totalPixelDist: 0, distanceM: 0, estimatedMinutes: 0 };
  }

  const goalNode =
    PIXEL_ROAD_NODES[destBuilding.roadNodeId] ??
    findNearestRoadNode(destBuilding.entranceX, destBuilding.entranceY);

  // If already right at the destination entrance, return direct final step
  const directDist = Math.hypot(
    destBuilding.entranceX - startPx.x,
    destBuilding.entranceY - startPx.y
  );
  if (
    directDist <= 28 &&
    !segmentCrossesSolidBuilding(startPx.x, startPx.y, destBuilding.entranceX, destBuilding.entranceY)
  ) {
    const meters = Math.round(directDist * 0.25);
    return {
      ok: true,
      waypoints: [{ x: destBuilding.entranceX, y: destBuilding.entranceY }],
      totalPixelDist: directDist,
      distanceM: meters,
      estimatedMinutes: Math.max(1, Math.ceil(meters / 80)),
    };
  }

  // Project startPx onto the nearest unobstructed yellow-road edge
  let bestEdge: { a: string; b: string; projX: number; projY: number; dist: number } | null = null;
  let fallbackEdge: { a: string; b: string; projX: number; projY: number; dist: number } | null = null;

  for (const [a, b] of PIXEL_ROAD_EDGES) {
    const na = PIXEL_ROAD_NODES[a];
    const nb = PIXEL_ROAD_NODES[b];
    if (!na || !nb) continue;
    const proj = projectPointToSegment(startPx.x, startPx.y, na.x, na.y, nb.x, nb.y);
    if (!fallbackEdge || proj.dist < fallbackEdge.dist) {
      fallbackEdge = { a, b, projX: proj.x, projY: proj.y, dist: proj.dist };
    }
    if (
      (!bestEdge || proj.dist < bestEdge.dist) &&
      !segmentCrossesSolidBuilding(startPx.x, startPx.y, proj.x, proj.y)
    ) {
      bestEdge = { a, b, projX: proj.x, projY: proj.y, dist: proj.dist };
    }
  }

  const snap = bestEdge ?? fallbackEdge;
  const entryCandidates: Array<{ id: string; initG: number }> = [];
  if (snap) {
    const na = PIXEL_ROAD_NODES[snap.a];
    const nb = PIXEL_ROAD_NODES[snap.b];
    entryCandidates.push({
      id: snap.a,
      initG: snap.dist + Math.hypot(na.x - snap.projX, na.y - snap.projY),
    });
    entryCandidates.push({
      id: snap.b,
      initG: snap.dist + Math.hypot(nb.x - snap.projX, nb.y - snap.projY),
    });
  } else {
    const nearest = findNearestRoadNode(startPx.x, startPx.y);
    entryCandidates.push({
      id: nearest.id,
      initG: Math.hypot(nearest.x - startPx.x, nearest.y - startPx.y),
    });
  }

  // Multi-source A* seeded with both endpoints of the projected road edge
  const open = new Set<string>();
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>();
  const fScore = new Map<string, number>();

  for (const entry of entryCandidates) {
    const node = PIXEL_ROAD_NODES[entry.id];
    const prevG = gScore.get(entry.id) ?? Infinity;
    if (entry.initG < prevG) {
      gScore.set(entry.id, entry.initG);
      fScore.set(entry.id, entry.initG + Math.hypot(goalNode.x - node.x, goalNode.y - node.y));
      open.add(entry.id);
    }
  }

  while (open.size > 0) {
    let current = '';
    let lowestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = id;
      }
    }

    if (current === goalNode.id) {
      const pathIds: string[] = [current];
      let cur = current;
      while (cameFrom.has(cur)) {
        cur = cameFrom.get(cur)!;
        pathIds.unshift(cur);
      }

      const waypoints: Array<{ x: number; y: number }> = [];
      if (snap && Math.hypot(snap.projX - startPx.x, snap.projY - startPx.y) > 3) {
        waypoints.push({ x: snap.projX, y: snap.projY });
      }
      for (const id of pathIds) {
        const pt = PIXEL_ROAD_NODES[id];
        const prev = waypoints[waypoints.length - 1] ?? startPx;
        if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 2) {
          waypoints.push({ x: pt.x, y: pt.y });
        }
      }
      // Ensure final waypoint lands cleanly at the building's exact entrance
      const last = waypoints[waypoints.length - 1];
      if (!last || Math.hypot(last.x - destBuilding.entranceX, last.y - destBuilding.entranceY) > 2) {
        waypoints.push({ x: destBuilding.entranceX, y: destBuilding.entranceY });
      }

      let totalPx = 0;
      let prev = startPx;
      for (const wp of waypoints) {
        totalPx += Math.hypot(wp.x - prev.x, wp.y - prev.y);
        prev = wp;
      }

      // Campus scale: ~1000 px ≈ 250 m -> 0.25 m/px
      const distanceM = totalPx < 4 ? 0 : Math.max(5, Math.round(totalPx * 0.25));
      const estimatedMinutes = Math.max(1, Math.ceil(distanceM / 80));

      return {
        ok: true,
        waypoints,
        totalPixelDist: totalPx,
        distanceM,
        estimatedMinutes,
      };
    }

    open.delete(current);
    const neighbors = ADJACENCY[current] ?? [];
    for (const edge of neighbors) {
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.cost;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current);
        gScore.set(edge.to, tentativeG);
        const nb = PIXEL_ROAD_NODES[edge.to];
        fScore.set(edge.to, tentativeG + Math.hypot(goalNode.x - nb.x, goalNode.y - nb.y));
        open.add(edge.to);
      }
    }
  }

  return { ok: false, waypoints: [], totalPixelDist: 0, distanceM: 0, estimatedMinutes: 0 };
}

// =========================================================================
// Solid Collision Boxes Matching campus-world-map.webp (1448 x 1086 logical)
// =========================================================================

export const SOLID_COLLISION_BOXES: CollisionBox[] = [
  // Building footprints (inset slightly; Admin top starts below the North Main Gate Avenue at y=104)
  ...PIXEL_BUILDINGS.filter((b) => b.id !== 'GATE').map((b) => ({
    minX: b.x + 4,
    minY: b.id === 'ADM' ? b.y + 24 : b.y + 4,
    maxX: b.x + b.w - 4,
    maxY: b.y + b.h - 4,
  })),
  // Top campus wall & iron fence left and right of Main Gate
  { minX: 0, minY: 0, maxX: 882, maxY: 82 },
  { minX: 978, minY: 0, maxX: WORLD_MAP_WIDTH, maxY: 82 },
  // West pine forest & rocky cliff wall
  { minX: 0, minY: 0, maxX: 332, maxY: 740 },
  // East pine forest & rocky cliff wall
  { minX: 1280, minY: 0, maxX: WORLD_MAP_WIDTH, maxY: WORLD_MAP_HEIGHT },
  // South forest cliff below Cricket / Football / Parking / East Loop
  { minX: 0, minY: 1052, maxX: WORLD_MAP_WIDTH, maxY: WORLD_MAP_HEIGHT },
  { minX: 1050, minY: 988, maxX: WORLD_MAP_WIDTH, maxY: WORLD_MAP_HEIGHT },
];

export function isPositionBlocked(px: number, py: number, radius = 6): boolean {
  const margin = 12;
  if (
    px < margin ||
    px > WORLD_MAP_WIDTH - margin ||
    py < 82 ||
    py > WORLD_MAP_HEIGHT - margin
  ) {
    return true;
  }

  for (const box of SOLID_COLLISION_BOXES) {
    if (
      px + radius > box.minX &&
      px - radius < box.maxX &&
      py + radius > box.minY &&
      py - radius < box.maxY
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Fallback procedural canvas matching the exact 1424x1105 layout while
 * /assets/campus-world-map.jpg loads (or in headless tests).
 */
export class PixelTilemapRenderer {
  private static cachedMapCanvas: HTMLCanvasElement | null = null;

  public static getMapCanvas(): HTMLCanvasElement {
    if (this.cachedMapCanvas) return this.cachedMapCanvas;

    const canvas = document.createElement('canvas');
    canvas.width = WORLD_MAP_WIDTH;
    canvas.height = WORLD_MAP_HEIGHT;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Lush mint-green grass base
    ctx.fillStyle = '#48C76A';
    ctx.fillRect(0, 0, WORLD_MAP_WIDTH, WORLD_MAP_HEIGHT);

    // Draw yellow road edges
    ctx.strokeStyle = '#F7DC79';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const [a, b] of PIXEL_ROAD_EDGES) {
      const na = PIXEL_ROAD_NODES[a];
      const nb = PIXEL_ROAD_NODES[b];
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.stroke();
    }

    // Draw clean building footprints
    for (const b of PIXEL_BUILDINGS) {
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#1D2440';
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);
    }

    this.cachedMapCanvas = canvas;
    return canvas;
  }
}
