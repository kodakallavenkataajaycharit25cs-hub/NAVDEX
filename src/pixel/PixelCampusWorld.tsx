import { worldToPixel } from './worldToPixel';
import confetti from 'canvas-confetti';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Footprints,
  MapPin,
  Navigation,
  PartyPopper,
  PawPrint,
  Sparkles,
  Square,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { Application, Container, Graphics, Sprite, Texture } from 'pixi.js';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PLACES_BY_ID } from '../data/campusPlaces';
import { useCampusStore } from '../store/useCampusStore';
import { PixelPetGenerator } from './pixelPetGenerator';
import { PixelSpriteGenerator } from './pixelSpriteGenerator';
import {
  computeClampedWorldPosition,
  computeInitialMapZoom,
  computeMinCoverZoom,
  findPixelMapRoute,
  getPixelBuilding,
  isPositionBlocked,
  MAX_MAP_ZOOM,
  PIXEL_BUILDINGS,
  PixelBuildingDef,
  PixelRouteResult,
  PixelTilemapRenderer,
  WORLD_MAP_HEIGHT,
  WORLD_MAP_IMAGE_URL,
  WORLD_MAP_WIDTH,
} from './pixelTilemap';
import {
  PixelAnimState,
  PixelCharacterConfig,
  PixelDirection,
  PixelPetSpecies,
  PixelPetState,
  profileToPixelConfig,
} from './types';

export interface PixelCampusWorldProps {
  onOpenStudio?: () => void;
}

interface Local2DWalkState {
  phase: 'preview' | 'walk' | 'arrived';
  building: PixelBuildingDef;
  route: PixelRouteResult;
}

export const PixelCampusWorld: React.FC<PixelCampusWorldProps> = ({ onOpenStudio }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const appRef = useRef<Application | null>(null);
  const worldContainerRef = useRef<Container | null>(null);
  const pathGraphicsRef = useRef<Graphics | null>(null);
  const highlightGraphicsRef = useRef<Graphics | null>(null);
  const emoteGraphicsRef = useRef<Graphics | null>(null);

  // Store state
  const profile = useCampusStore((s) => s.profile);
  const uiMode = useCampusStore((s) => s.uiMode);
  const activeSheet = useCampusStore((s) => s.activeSheet);
  const demoMode = useCampusStore((s) => s.demoMode);
  const liveFix = useCampusStore((s) => s.liveFix);
  const currentBlockId = useCampusStore((s) => s.currentBlockId);
  const selectedPlaceId = useCampusStore((s) => s.selectedPlaceId);
  const selectDestination = useCampusStore((s) => s.selectDestination);
  const setCurrentBlock = useCampusStore((s) => s.setCurrentBlock);
  const triggerArrival = useCampusStore((s) => s.triggerArrival);
  const syncWalkProgress = useCampusStore((s) => s.syncWalkProgressFromFrame);

  // Texture Cache to prevent GC leaks and keep steady 60 FPS
  const textureCacheRef = useRef<Map<string, Texture>>(new Map());
  const sheetVersionRef = useRef(PixelSpriteGenerator.getSheetVersion());

  // Character config synced with store profile
  const charConfigRef = useRef<PixelCharacterConfig>(profileToPixelConfig(profile));
  useEffect(() => {
    charConfigRef.current = profileToPixelConfig(profile);
  }, [profile]);

  // Case 005: Initial spawn matches active liveFix or currentBlockId (not hardcoded GATE)
  const initialBuilding =
    getPixelBuilding(currentBlockId) ?? getPixelBuilding('GATE') ?? PIXEL_BUILDINGS[0];
  const initialLivePx = !demoMode && liveFix ? worldToPixel(liveFix.world) : null;
  const spawnX = initialLivePx ? initialLivePx.x : initialBuilding.entranceX;
  const spawnY = initialLivePx ? initialLivePx.y : initialBuilding.entranceY;

  const lastSyncedBlockRef = useRef<string>(currentBlockId);
  const hasSnappedLiveFixRef = useRef<boolean>(!!initialLivePx);
  const playerPosRef = useRef({ x: spawnX, y: spawnY });
  const playerDirRef = useRef<PixelDirection>('down');
  const playerAnimRef = useRef<PixelAnimState>('idle');
  const playerFrameRef = useRef(0);

  const petPosRef = useRef({ x: spawnX - 24, y: spawnY + 4 });
  const petDirRef = useRef<PixelDirection>('down');
  const petAnimRef = useRef<PixelPetState>('idle');
  const petFrameRef = useRef(0);

  const petEmoteRef = useRef<{
    type: 'heart' | 'exclamation' | 'music' | null;
    timer: number;
  }>({ type: null, timer: 0 });

  const breadcrumbsRef = useRef<Array<{ x: number; y: number }>>([
    { x: spawnX - 10, y: spawnY },
    { x: spawnX - 20, y: spawnY + 2 },
  ]);

  // Case 003: Responsive initial zoom — enlarged full-bleed on laptop, crisp fit on mobile (zero empty green void)
  const initialZoom =
    typeof window !== 'undefined'
      ? computeInitialMapZoom(window.innerWidth, window.innerHeight)
      : 1.35;
  const cameraRef = useRef({
    x: spawnX,
    y: spawnY + 120,
    zoom: initialZoom,
    targetX: null as number | null,
    targetY: null as number | null,
    isDragging: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
  });

  // Active 2D road-graph route waypoints for both global store walks and 2D-only building walks
  const activePixelWaypointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const activeRouteTotalPxRef = useRef(0);
  const walkedPxRef = useRef(0);
  const waypointIdxRef = useRef(0);
  const hoveredBuildingRef = useRef<PixelBuildingDef | null>(null);

  // Local navigation state for 2D-only buildings on the final map (Cricket, Football, Parking, etc.)
  const [local2DWalk, setLocal2DWalk] = useState<Local2DWalkState | null>(null);
  const local2DWalkRef = useRef<Local2DWalkState | null>(null);
  useEffect(() => {
    local2DWalkRef.current = local2DWalk;
  }, [local2DWalk]);

  const keysPressedRef = useRef<Record<string, boolean>>({});
  const isSprintingRef = useRef(false);
  const [isSprinting, setIsSprinting] = useState(false);

  const [currentAreaName, setCurrentAreaName] = useState<string>(
    initialBuilding.name.toUpperCase()
  );
  const [nearbyBuilding, setNearbyBuilding] = useState<PixelBuildingDef | null>(null);
  const nearbyBuildingRef = useRef<PixelBuildingDef | null>(null);
  useEffect(() => {
    nearbyBuildingRef.current = nearbyBuilding;
  }, [nearbyBuilding]);

  const triggerPetEmote = useCallback((type: 'heart' | 'exclamation' | 'music') => {
    petEmoteRef.current = { type, timer: 2.2 };
  }, []);

  // Preload all 12 artist sprite sheets on mount and flush texture cache when ready
  useEffect(() => {
    PixelSpriteGenerator.preloadAllSheets();
    return PixelSpriteGenerator.subscribeSheetsReady(() => {
      sheetVersionRef.current = PixelSpriteGenerator.getSheetVersion();
      textureCacheRef.current.clear();
    });
  }, []);

  // Open either global destination card (for CAMPUS_PLACES) or local 2D card (for 2D-only map buildings)
  const handleSelectMapBuilding = useCallback(
    (building: PixelBuildingDef) => {
      const store = useCampusStore.getState();
      const originPx =
        !store.demoMode && store.liveFix ? worldToPixel(store.liveFix.world) : playerPosRef.current;
      const route = findPixelMapRoute(originPx, building.id);
      activePixelWaypointsRef.current = route.ok ? route.waypoints : [];
      activeRouteTotalPxRef.current = route.totalPixelDist;
      waypointIdxRef.current = 0;

      // Smoothly pan camera to frame the selected building
      cameraRef.current.targetX = building.x + building.w * 0.5;
      cameraRef.current.targetY = building.y + building.h * 0.5;

      if (PLACES_BY_ID[building.id]) {
        setLocal2DWalk(null);
        selectDestination(building.id);
      } else {
        setLocal2DWalk({
          phase: 'preview',
          building,
          route,
        });
      }
    },
    [selectDestination]
  );

  // Celebration upon global store arrival
  useEffect(() => {
    if (uiMode === 'arrived') {
      playerAnimRef.current = 'celebrate';
      petAnimRef.current = 'celebrate';
      triggerPetEmote('heart');
      try {
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.6 },
          colors: ['#5A4FE8', '#FF8A5B', '#FFE59A', '#16A34A'],
        });
      } catch {
        // Ignore in headless environments
      }
    }
  }, [uiMode, triggerPetEmote]);

  // Case 005: Only teleport player in Demo Mode when currentBlockId genuinely changes (never reset on Stop/Explore)
  useEffect(() => {
    if (!demoMode) {
      hasSnappedLiveFixRef.current = false;
      return;
    }
    if (uiMode === 'walk') return;
    if (currentBlockId === lastSyncedBlockRef.current) return;
    lastSyncedBlockRef.current = currentBlockId;
    const b = getPixelBuilding(currentBlockId);
    if (b) {
      playerPosRef.current = { x: b.entranceX, y: b.entranceY };
      petPosRef.current = { x: b.entranceX - 20, y: b.entranceY + 4 };
      breadcrumbsRef.current = [{ x: b.entranceX - 10, y: b.entranceY }];
      cameraRef.current.targetX = null;
      cameraRef.current.targetY = null;
      cameraRef.current.x = b.entranceX;
      cameraRef.current.y = b.entranceY;
      setCurrentAreaName(b.name.toUpperCase());
    }
  }, [currentBlockId, uiMode, demoMode]);

  // Case 005: Snap to first Live GPS fix immediately and dynamically recompute shortest path as GPS updates
  useEffect(() => {
    if (demoMode || !liveFix) return;
    const livePx = worldToPixel(liveFix.world);
    if (!hasSnappedLiveFixRef.current) {
      hasSnappedLiveFixRef.current = true;
      playerPosRef.current = { x: livePx.x, y: livePx.y };
      petPosRef.current = { x: livePx.x - 20, y: livePx.y + 4 };
      breadcrumbsRef.current = [{ x: livePx.x - 10, y: livePx.y }];
      cameraRef.current.x = livePx.x;
      cameraRef.current.y = livePx.y;
    }

    const activeLocal = local2DWalkRef.current;
    if (activeLocal && activeLocal.phase !== 'arrived') {
      const nextRoute = findPixelMapRoute(livePx, activeLocal.building.id);
      activePixelWaypointsRef.current = nextRoute.ok ? nextRoute.waypoints : [];
      activeRouteTotalPxRef.current = nextRoute.totalPixelDist;
      waypointIdxRef.current = 0;
      const distToDest = Math.hypot(
        livePx.x - activeLocal.building.entranceX,
        livePx.y - activeLocal.building.entranceY
      );
      if (activeLocal.phase === 'walk' && distToDest <= 26) {
        playerAnimRef.current = 'celebrate';
        petAnimRef.current = 'celebrate';
        triggerPetEmote('heart');
        setLocal2DWalk({ ...activeLocal, phase: 'arrived', route: nextRoute });
      } else {
        setLocal2DWalk({ ...activeLocal, route: nextRoute });
      }
      return;
    }

    if (selectedPlaceId) {
      const targetB = getPixelBuilding(selectedPlaceId);
      if (targetB) {
        const nextRoute = findPixelMapRoute(livePx, targetB.id);
        activePixelWaypointsRef.current = nextRoute.ok ? nextRoute.waypoints : [];
        activeRouteTotalPxRef.current = nextRoute.totalPixelDist;
        waypointIdxRef.current = 0;
      }
    }
  }, [demoMode, liveFix, selectedPlaceId, triggerPetEmote]);

  // Recompute exact yellow-road 2D route whenever global selectedPlaceId or walk mode updates
  useEffect(() => {
    if (!selectedPlaceId) {
      if (!local2DWalkRef.current) {
        activePixelWaypointsRef.current = [];
        cameraRef.current.targetX = null;
        cameraRef.current.targetY = null;
      }
      return;
    }

    const targetB = getPixelBuilding(selectedPlaceId);
    if (!targetB) return;

    const originPx = !demoMode && liveFix ? worldToPixel(liveFix.world) : playerPosRef.current;
    const route = findPixelMapRoute(originPx, targetB.id);
    activePixelWaypointsRef.current = route.ok ? route.waypoints : [];
    activeRouteTotalPxRef.current = route.totalPixelDist;
    waypointIdxRef.current = 0;
    walkedPxRef.current = 0;

    if (uiMode === 'walk') {
      setLocal2DWalk(null);
      cameraRef.current.targetX = null;
      cameraRef.current.targetY = null;
      playerAnimRef.current = 'walk';
      petAnimRef.current = 'walk';
      triggerPetEmote('exclamation');
    } else if (uiMode === 'explore') {
      cameraRef.current.targetX = targetB.x + targetB.w * 0.5;
      cameraRef.current.targetY = targetB.y + targetB.h * 0.5;
    }
  }, [selectedPlaceId, uiMode, demoMode, liveFix, triggerPetEmote]);

  // Start local 2D walk for map-only buildings (AI/ML & IT, ECE, Canteen, Cricket, Football, Parking, etc.)
  const startLocal2DWalk = useCallback(() => {
    if (!local2DWalk) return;
    const originPx = !demoMode && liveFix ? worldToPixel(liveFix.world) : playerPosRef.current;
    const route = findPixelMapRoute(originPx, local2DWalk.building.id);
    activePixelWaypointsRef.current = route.ok ? route.waypoints : [];
    activeRouteTotalPxRef.current = route.totalPixelDist;
    waypointIdxRef.current = 0;
    walkedPxRef.current = 0;
    cameraRef.current.targetX = null;
    cameraRef.current.targetY = null;
    playerAnimRef.current = 'walk';
    petAnimRef.current = 'walk';
    triggerPetEmote('exclamation');
    setLocal2DWalk({
      phase: 'walk',
      building: local2DWalk.building,
      route,
    });
  }, [local2DWalk, demoMode, liveFix, triggerPetEmote]);

  const stopLocal2DWalk = useCallback(() => {
    setLocal2DWalk(null);
    activePixelWaypointsRef.current = [];
    cameraRef.current.targetX = null;
    cameraRef.current.targetY = null;
    playerAnimRef.current = 'idle';
    petAnimRef.current = 'sit';
  }, []);

  // Case 005: Let users set ANY 2D map building (AIML/IT, ECE, Canteen, Cricket, etc.) as their current location
  const teleportTo2DBuilding = useCallback(
    (building: PixelBuildingDef) => {
      playerPosRef.current = { x: building.entranceX, y: building.entranceY };
      petPosRef.current = { x: building.entranceX - 20, y: building.entranceY + 4 };
      breadcrumbsRef.current = [{ x: building.entranceX - 10, y: building.entranceY }];
      cameraRef.current.targetX = null;
      cameraRef.current.targetY = null;
      cameraRef.current.x = building.entranceX;
      cameraRef.current.y = building.entranceY;
      setCurrentAreaName(building.name.toUpperCase());
      setLocal2DWalk(null);
      activePixelWaypointsRef.current = [];

      const PIXEL_TO_GLOBAL_ID: Record<string, string> = {
        AIML: 'COE',
        ECE: 'E1',
        CANTEEN: 'C1',
        BASKETBALL: 'C1',
        NB: 'LIB',
        FIRST_GRADE: 'SIC',
        ARCH_STUDIO: 'S1',
        PARKING: 'T1',
        BOYS_HOSTEL: 'CSE',
        G_HOSTEL: 'E1',
        CRICKET: 'S1',
        FOOTBALL: 'S1',
      };
      const mappedGlobal = PLACES_BY_ID[building.id]
        ? building.id
        : PIXEL_TO_GLOBAL_ID[building.id];
      if (mappedGlobal) {
        lastSyncedBlockRef.current = mappedGlobal;
        setCurrentBlock(mappedGlobal, 'manual');
      }
    },
    [setCurrentBlock]
  );

  // Texture Cache Helpers
  const getCachedPlayerTexture = useCallback(
    (
      config: PixelCharacterConfig,
      dir: PixelDirection,
      anim: PixelAnimState,
      frame: number
    ): Texture => {
      const key = `p_${sheetVersionRef.current}_${config.avatarPreset}_${config.outfitTone}_${dir}_${anim}_${frame}`;
      let tex = textureCacheRef.current.get(key);
      if (!tex) {
        const canvas = PixelSpriteGenerator.renderFrame(config, dir, anim, frame);
        tex = Texture.from(canvas);
        tex.source.scaleMode = 'nearest';
        textureCacheRef.current.set(key, tex);
      }
      return tex;
    },
    []
  );

  const getCachedPetTexture = useCallback(
    (
      species: PixelPetSpecies,
      dir: PixelDirection,
      anim: PixelPetState,
      frame: number
    ): Texture => {
      const key = `pet_${species}_${dir}_${anim}_${frame}`;
      let tex = textureCacheRef.current.get(key);
      if (!tex) {
        const canvas = PixelPetGenerator.renderPetFrame(species, dir, anim, frame);
        tex = Texture.from(canvas);
        tex.source.scaleMode = 'nearest';
        textureCacheRef.current.set(key, tex);
      }
      return tex;
    },
    []
  );

  // Mount PixiJS Canvas Application
  useEffect(() => {
    let isCancelled = false;
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth || 800;
    const height = container.clientHeight || window.innerHeight || 600;

    const app = new Application();
    appRef.current = app;

    let resizeObserver: ResizeObserver | null = null;
    let wheelHandler: ((e: WheelEvent) => void) | null = null;
    let canvasPointerDown: ((e: PointerEvent) => void) | null = null;
    let canvasPointerMove: ((e: PointerEvent) => void) | null = null;
    let canvasPointerUp: ((e: PointerEvent) => void) | null = null;

    (async () => {
      try {
        await app.init({
          width,
          height,
          backgroundColor: '#2B7A3B',
          autoDensity: true,
          resolution: Math.min(window.devicePixelRatio || 1, 2),
          antialias: false,
          roundPixels: true,
        });

        if (isCancelled) {
          if (app.renderer) {
            app.destroy(true, { children: true });
          }
          return;
        }

        app.canvas.style.touchAction = 'none';
        container.appendChild(app.canvas);

        const world = new Container();
        worldContainerRef.current = world;
        app.stage.addChild(world);

        // 1. Final World Design 2x Map Sprite (2896x2172 @2x rendered in 1448x1086 logical space)
        const fallbackCanvas = PixelTilemapRenderer.getMapCanvas();
        const fallbackTex = Texture.from(fallbackCanvas);
        fallbackTex.source.scaleMode = 'nearest';
        const mapSprite = new Sprite(fallbackTex);
        mapSprite.width = WORLD_MAP_WIDTH;
        mapSprite.height = WORLD_MAP_HEIGHT;
        world.addChild(mapSprite);

        // Load the final 2x World Design image cleanly into the map Sprite
        const mapImg = new Image();
        mapImg.crossOrigin = 'anonymous';
        mapImg.onload = () => {
          if (isCancelled || !app.renderer) return;
          const artTex = Texture.from(mapImg);
          artTex.source.scaleMode = 'linear';
          mapSprite.texture = artTex;
          mapSprite.width = WORLD_MAP_WIDTH;
          mapSprite.height = WORLD_MAP_HEIGHT;
        };
        mapImg.src = WORLD_MAP_IMAGE_URL;

        // 2. Building Hover / Selection Highlight Layer
        const highlightGraphics = new Graphics();
        highlightGraphicsRef.current = highlightGraphics;
        world.addChild(highlightGraphics);

        // 3. Active Route & Paw-Print Trail Layer (strictly along yellow roads)
        const pathGraphics = new Graphics();
        pathGraphicsRef.current = pathGraphics;
        world.addChild(pathGraphics);

        // 4. Pet Companion Sprite
        const initialPetTexture = getCachedPetTexture('dog', 'down', 'idle', 0);
        const petSprite = new Sprite(initialPetTexture);
        petSprite.anchor.set(0.5, 0.88);
        petSprite.scale.set(0.95);
        petSprite.eventMode = 'static';
        petSprite.cursor = 'pointer';
        petSprite.on('pointerdown', () => {
          triggerPetEmote('heart');
          petAnimRef.current = 'celebrate';
        });
        world.addChild(petSprite);

        // 5. Pet Emotion Bubble Layer
        const emoteGraphics = new Graphics();
        emoteGraphicsRef.current = emoteGraphics;
        world.addChild(emoteGraphics);

        // 6. Player Character Sprite (Final Artist Pixel Art)
        const initialPlayerTexture = getCachedPlayerTexture(
          charConfigRef.current,
          'down',
          'idle',
          0
        );
        const playerSprite = new Sprite(initialPlayerTexture);
        playerSprite.anchor.set(0.5, 0.92);
        playerSprite.scale.set(1.22);
        world.addChild(playerSprite);

        // Interactive Pointer Hover, Drag-to-Pan, Mobile Pinch-to-Zoom & Building Click
        let dragStartScreenX = 0;
        let dragStartScreenY = 0;
        let dragStartCamX = 0;
        let dragStartCamY = 0;
        let didDrag = false;
        let isPinching = false;

        // Track active touch/pointer contacts for native 2-finger mobile pinch-to-zoom
        const activePointers = new Map<number, { x: number; y: number }>();
        let pinchStartDist = 0;
        let pinchStartZoom = cameraRef.current.zoom;
        let pinchStartMidWorldX = cameraRef.current.x;
        let pinchStartMidWorldY = cameraRef.current.y;

        canvasPointerDown = (e: PointerEvent) => {
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (activePointers.size === 2) {
            const pts = Array.from(activePointers.values());
            pinchStartDist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
            pinchStartZoom = cameraRef.current.zoom;
            const rect = app.canvas.getBoundingClientRect();
            const midScreenX = (pts[0].x + pts[1].x) * 0.5 - rect.left;
            const midScreenY = (pts[0].y + pts[1].y) * 0.5 - rect.top;
            pinchStartMidWorldX = (midScreenX - world.x) / Math.max(0.01, world.scale.x);
            pinchStartMidWorldY = (midScreenY - world.y) / Math.max(0.01, world.scale.y);
            isPinching = true;
            didDrag = true;
            cameraRef.current.isDragging = false;
          }
        };

        canvasPointerMove = (e: PointerEvent) => {
          if (!activePointers.has(e.pointerId)) return;
          activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (isPinching && activePointers.size >= 2) {
            const pts = Array.from(activePointers.values());
            const dist = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
            const minZoom = computeMinCoverZoom(app.screen.width, app.screen.height);
            const nextZoom = Math.min(
              MAX_MAP_ZOOM,
              Math.max(minZoom, pinchStartZoom * (dist / pinchStartDist))
            );
            cameraRef.current.zoom = nextZoom;
            cameraRef.current.targetX = Math.max(0, Math.min(WORLD_MAP_WIDTH, pinchStartMidWorldX));
            cameraRef.current.targetY = Math.max(0, Math.min(WORLD_MAP_HEIGHT, pinchStartMidWorldY));
          }
        };

        canvasPointerUp = (e: PointerEvent) => {
          activePointers.delete(e.pointerId);
          if (activePointers.size < 2) {
            isPinching = false;
          }
        };

        app.canvas.addEventListener('pointerdown', canvasPointerDown);
        app.canvas.addEventListener('pointermove', canvasPointerMove);
        app.canvas.addEventListener('pointerup', canvasPointerUp);
        app.canvas.addEventListener('pointercancel', canvasPointerUp);

        mapSprite.eventMode = 'static';
        mapSprite.cursor = 'grab';

        mapSprite.on('pointerdown', (e) => {
          if (isPinching || activePointers.size >= 2) return;
          cameraRef.current.isDragging = true;
          didDrag = false;
          dragStartScreenX = e.global.x;
          dragStartScreenY = e.global.y;
          dragStartCamX = cameraRef.current.x;
          dragStartCamY = cameraRef.current.y;
          mapSprite.cursor = 'grabbing';
        });

        mapSprite.on('pointermove', (e) => {
          if (isPinching || activePointers.size >= 2) return;
          const localPos = e.getLocalPosition(world);
          if (cameraRef.current.isDragging) {
            const dx = e.global.x - dragStartScreenX;
            const dy = e.global.y - dragStartScreenY;
            if (Math.hypot(dx, dy) > 6) {
              didDrag = true;
              const z = cameraRef.current.zoom;
              cameraRef.current.targetX = Math.max(
                0,
                Math.min(WORLD_MAP_WIDTH, dragStartCamX - dx / z)
              );
              cameraRef.current.targetY = Math.max(
                0,
                Math.min(WORLD_MAP_HEIGHT, dragStartCamY - dy / z)
              );
            }
            return;
          }

          let hovered: PixelBuildingDef | null = null;
          for (const b of PIXEL_BUILDINGS) {
            if (
              localPos.x >= b.x &&
              localPos.x <= b.x + b.w &&
              localPos.y >= b.y &&
              localPos.y <= b.y + b.h
            ) {
              hovered = b;
              break;
            }
          }
          hoveredBuildingRef.current = hovered;
          mapSprite.cursor = hovered ? 'pointer' : 'grab';
        });

        const endDrag = () => {
          cameraRef.current.isDragging = false;
          mapSprite.cursor = hoveredBuildingRef.current ? 'pointer' : 'grab';
        };

        mapSprite.on('pointerup', (e) => {
          const wasDrag = didDrag || isPinching;
          endDrag();
          if (wasDrag) return;

          const localPos = e.getLocalPosition(world);
          for (const b of PIXEL_BUILDINGS) {
            if (
              localPos.x >= b.x &&
              localPos.x <= b.x + b.w &&
              localPos.y >= b.y &&
              localPos.y <= b.y + b.h
            ) {
              handleSelectMapBuilding(b);
              return;
            }
          }
        });
        mapSprite.on('pointerupoutside', endDrag);
        mapSprite.on('pointercancel', endDrag);

        // Case 003: Smooth wheel zoom clamped to cover-fit minimum so empty margins never appear
        wheelHandler = (e: WheelEvent) => {
          e.preventDefault();
          const delta = e.deltaY > 0 ? -0.15 : 0.15;
          const minZoom = computeMinCoverZoom(app.screen.width, app.screen.height);
          cameraRef.current.zoom = Math.min(
            MAX_MAP_ZOOM,
            Math.max(minZoom, cameraRef.current.zoom + delta)
          );
        };
        app.canvas.addEventListener('wheel', wheelHandler, { passive: false });

        // ResizeObserver — keep zoom >= cover-fit minimum when window resizes
        resizeObserver = new ResizeObserver((entries) => {
          for (const entry of entries) {
            const w = Math.floor(entry.contentRect.width);
            const h = Math.floor(entry.contentRect.height);
            if (w > 0 && h > 0 && app.renderer) {
              app.renderer.resize(w, h);
              const minZoom = computeMinCoverZoom(w, h);
              if (cameraRef.current.zoom < minZoom) {
                cameraRef.current.zoom = minZoom;
              }
            }
          }
        });
        resizeObserver.observe(container);

        let animTick = 0;
        let lastTime = performance.now();
        let lastHudSync = 0;

        // Main 60 FPS Loop
        app.ticker.add(() => {
          const now = performance.now();
          const dt = Math.min((now - lastTime) / 1000, 0.1);
          lastTime = now;
          animTick += dt;

          const speedMultiplier = isSprintingRef.current ? 1.8 : 1.0;
          const frameInterval = isSprintingRef.current ? 0.09 : 0.14;

          if (animTick >= frameInterval) {
            animTick = 0;
            playerFrameRef.current = (playerFrameRef.current + 1) % 4;
            petFrameRef.current = (petFrameRef.current + 1) % 4;
          }

          if (petEmoteRef.current.timer > 0) {
            petEmoteRef.current.timer -= dt;
          }

          // ==========================================
          // 1. AUTONOMOUS A* WALK OR MANUAL EXPLORE
          // ==========================================
          const storeState = useCampusStore.getState();
          const currentUIMode = storeState.uiMode;
          const currentSpeed = storeState.demoSpeed;
          const localWalk = local2DWalkRef.current;

          const isGlobalWalk = currentUIMode === 'walk';
          const isLocalWalk = localWalk?.phase === 'walk';
          const waypoints = activePixelWaypointsRef.current;

          let isWalking = false;

          if (!storeState.demoMode) {
            if (storeState.liveFix) {
              const target = worldToPixel(storeState.liveFix.world);
              const pos = playerPosRef.current;
              const dx = target.x - pos.x;
              const dy = target.y - pos.y;
              isWalking = Math.hypot(dx, dy) > 1;
              const blend = 1 - Math.exp(-8 * dt);
              pos.x += dx * blend;
              pos.y += dy * blend;
              if (isWalking) playerDirRef.current = Math.abs(dx) > Math.abs(dy)
                ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
            }
            playerAnimRef.current = isWalking ? 'walk' : 'idle';
          } else if ((isGlobalWalk || isLocalWalk) && waypoints.length > 0) {
            const effectiveSpeed = isGlobalWalk ? currentSpeed : 1;
            if (effectiveSpeed === 0) {
              playerAnimRef.current = 'idle';
              petAnimRef.current = 'sit';
            } else {
              isWalking = true;
              playerAnimRef.current = 'walk';
              petAnimRef.current = effectiveSpeed >= 4 || isSprintingRef.current ? 'run' : 'walk';

              const curIdx = Math.min(waypointIdxRef.current, waypoints.length - 1);
              const targetWp = waypoints[curIdx];
              const dx = targetWp.x - playerPosRef.current.x;
              const dy = targetWp.y - playerPosRef.current.y;
              const dist = Math.hypot(dx, dy);

              const movePxPerSec = 95 * effectiveSpeed * speedMultiplier;
              const step = movePxPerSec * dt;

              if (dist > 3) {
                const advance = Math.min(step, dist);
                playerPosRef.current.x += (dx / dist) * advance;
                playerPosRef.current.y += (dy / dist) * advance;
                walkedPxRef.current += advance;

                if (Math.abs(dx) > Math.abs(dy)) {
                  playerDirRef.current = dx > 0 ? 'right' : 'left';
                } else {
                  playerDirRef.current = dy > 0 ? 'down' : 'up';
                }
              } else if (curIdx < waypoints.length - 1) {
                waypointIdxRef.current += 1;
              } else {
                // Arrived cleanly at entrance!
                playerPosRef.current.x = targetWp.x;
                playerPosRef.current.y = targetWp.y;
                if (isGlobalWalk) {
                  triggerArrival();
                } else if (isLocalWalk && localWalk) {
                  playerAnimRef.current = 'celebrate';
                  petAnimRef.current = 'celebrate';
                  triggerPetEmote('heart');
                  setLocal2DWalk({ ...localWalk, phase: 'arrived' });
                  try {
                    confetti({
                      particleCount: 55,
                      spread: 68,
                      origin: { y: 0.6 },
                      colors: ['#5A4FE8', '#FF8A5B', '#FFE59A', '#16A34A'],
                    });
                  } catch {
                    // ignore
                  }
                }
              }
            }
          } else if (currentUIMode === 'explore' && localWalk?.phase !== 'arrived') {
            // Manual WASD / Arrow / D-Pad walking with smooth wall sliding
            let mx = 0;
            let my = 0;
            const keys = keysPressedRef.current;

            if (keys['ArrowUp'] || keys['KeyW']) my -= 1;
            if (keys['ArrowDown'] || keys['KeyS']) my += 1;
            if (keys['ArrowLeft'] || keys['KeyA']) mx -= 1;
            if (keys['ArrowRight'] || keys['KeyD']) mx += 1;

            if (mx !== 0 || my !== 0) {
              isWalking = true;
              cameraRef.current.targetX = null;
              cameraRef.current.targetY = null;
              playerAnimRef.current = 'walk';
              petAnimRef.current = isSprintingRef.current ? 'run' : 'walk';

              const len = Math.hypot(mx, my);
              const walkSpeed = 105 * speedMultiplier * dt;
              const vx = (mx / len) * walkSpeed;
              const vy = (my / len) * walkSpeed;

              if (!isPositionBlocked(playerPosRef.current.x + vx, playerPosRef.current.y)) {
                playerPosRef.current.x += vx;
              }
              if (!isPositionBlocked(playerPosRef.current.x, playerPosRef.current.y + vy)) {
                playerPosRef.current.y += vy;
              }

              if (Math.abs(mx) > Math.abs(my)) {
                playerDirRef.current = mx > 0 ? 'right' : 'left';
              } else {
                playerDirRef.current = my > 0 ? 'down' : 'up';
              }
            } else {
              playerAnimRef.current = 'idle';
            }
          }

          // ==========================================
          // 2. PET COMPANION FOLLOW
          // ==========================================
          const playerPos = playerPosRef.current;
          const petPos = petPosRef.current;
          const crumbs = breadcrumbsRef.current;
          const lastCrumb = crumbs[crumbs.length - 1];

          if (!lastCrumb || Math.hypot(playerPos.x - lastCrumb.x, playerPos.y - lastCrumb.y) > 12) {
            crumbs.push({ x: playerPos.x, y: playerPos.y });
            if (crumbs.length > 18) crumbs.shift();
          }

          const distToPlayer = Math.hypot(playerPos.x - petPos.x, playerPos.y - petPos.y);
          if (distToPlayer > 85) {
            petAnimRef.current = 'run';
            const target = crumbs[0] || playerPos;
            const pdx = target.x - petPos.x;
            const pdy = target.y - petPos.y;
            const pdist = Math.max(1, Math.hypot(pdx, pdy));
            petPos.x += (pdx / pdist) * 140 * dt;
            petPos.y += (pdy / pdist) * 140 * dt;
            petDirRef.current = Math.abs(pdx) > Math.abs(pdy) ? (pdx > 0 ? 'right' : 'left') : pdy > 0 ? 'down' : 'up';
          } else if (distToPlayer > 28) {
            petAnimRef.current = isSprintingRef.current ? 'run' : 'walk';
            const target = crumbs[0] || playerPos;
            const pdx = target.x - petPos.x;
            const pdy = target.y - petPos.y;
            const pdist = Math.hypot(pdx, pdy);
            if (pdist > 2) {
              petPos.x += (pdx / pdist) * 86 * speedMultiplier * dt;
              petPos.y += (pdy / pdist) * 86 * speedMultiplier * dt;
              petDirRef.current = Math.abs(pdx) > Math.abs(pdy) ? (pdx > 0 ? 'right' : 'left') : pdy > 0 ? 'down' : 'up';
            }
          } else if (!isWalking) {
            petAnimRef.current =
              currentUIMode === 'arrived' || localWalk?.phase === 'arrived' ? 'celebrate' : 'sit';
          }

          // ==========================================
          // 3. UPDATE SPRITE TEXTURES & DEPTH ORDER
          // ==========================================
          // Case 006: Keep character & pet visible while GPS acquires or checks signal (never vanish on map)
          playerSprite.visible = true;
          petSprite.visible = true;
          playerSprite.x = Math.round(playerPos.x);
          playerSprite.y = Math.round(playerPos.y);
          playerSprite.texture = getCachedPlayerTexture(
            charConfigRef.current,
            playerDirRef.current,
            playerAnimRef.current,
            playerFrameRef.current
          );

          petSprite.x = Math.round(petPos.x);
          petSprite.y = Math.round(petPos.y);
          petSprite.texture = getCachedPetTexture(
            charConfigRef.current.petSpecies,
            petDirRef.current,
            petAnimRef.current,
            petFrameRef.current
          );

          // Pet emotion bubble
          emoteGraphics.clear();
          if (petEmoteRef.current.timer > 0 && petEmoteRef.current.type) {
            const ex = petPos.x;
            const ey = petPos.y - 22;

            emoteGraphics.roundRect(ex - 9, ey - 8, 18, 13, 4);
            emoteGraphics.fill({ color: 0xfffdf9, alpha: 0.96 });
            emoteGraphics.stroke({ width: 1.5, color: 0x1d2440 });

            if (petEmoteRef.current.type === 'heart') {
              emoteGraphics.circle(ex - 2.5, ey - 2.5, 2.2);
              emoteGraphics.circle(ex + 2.5, ey - 2.5, 2.2);
              emoteGraphics.moveTo(ex - 4.7, ey - 1.5);
              emoteGraphics.lineTo(ex, ey + 3);
              emoteGraphics.lineTo(ex + 4.7, ey - 1.5);
              emoteGraphics.fill({ color: 0xef4444 });
            } else if (petEmoteRef.current.type === 'exclamation') {
              emoteGraphics.rect(ex - 1, ey - 5.5, 2, 5);
              emoteGraphics.circle(ex, ey + 1.5, 1.2);
              emoteGraphics.fill({ color: 0x5a4fe8 });
            }
          }

          // ==========================================
          // 4. BUILDING HIGHLIGHT & PAW-PRINT ROUTE
          // ==========================================
          highlightGraphics.clear();
          const activeDestBuilding =
            localWalk?.building ?? getPixelBuilding(storeState.selectedPlaceId);

          if (hoveredBuildingRef.current && hoveredBuildingRef.current.id !== activeDestBuilding?.id) {
            const hb = hoveredBuildingRef.current;
            highlightGraphics.roundRect(hb.x - 3, hb.y - 3, hb.w + 6, hb.h + 6, 8);
            highlightGraphics.stroke({ width: 2.5, color: 0xfffdf9, alpha: 0.85 });
          }

          if (activeDestBuilding) {
            const pulse = 0.65 + 0.35 * Math.sin(now * 0.006);
            highlightGraphics.roundRect(
              activeDestBuilding.x - 4,
              activeDestBuilding.y - 4,
              activeDestBuilding.w + 8,
              activeDestBuilding.h + 8,
              10
            );
            highlightGraphics.fill({ color: 0x5a4fe8, alpha: 0.12 * pulse });
            highlightGraphics.stroke({ width: 3, color: 0x5a4fe8, alpha: 0.9 });
          }

          pathGraphics.clear();
          if (waypoints.length > 0 && activeDestBuilding) {
            const curIdx = Math.min(waypointIdxRef.current, waypoints.length - 1);
            const remainingPts = [
              { x: playerPos.x, y: playerPos.y },
              ...waypoints.slice(curIdx),
            ];

            // Soft road route line
            pathGraphics.beginPath();
            pathGraphics.moveTo(remainingPts[0].x, remainingPts[0].y);
            for (let i = 1; i < remainingPts.length; i++) {
              pathGraphics.lineTo(remainingPts[i].x, remainingPts[i].y);
            }
            pathGraphics.stroke({ width: 4, color: 0x5a4fe8, alpha: 0.45 });

            // Paw-print dots along the yellow road
            for (let i = 0; i < remainingPts.length - 1; i++) {
              const p1 = remainingPts[i];
              const p2 = remainingPts[i + 1];
              const segDist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
              const steps = Math.floor(segDist / 18);
              for (let s = 1; s <= steps; s++) {
                const rx = p1.x + (p2.x - p1.x) * (s / (steps + 1));
                const ry = p1.y + (p2.y - p1.y) * (s / (steps + 1));
                // Main paw pad
                pathGraphics.circle(rx, ry, 3);
                pathGraphics.fill({ color: 0x5a4fe8, alpha: 0.9 });
                // Tiny toe beans
                pathGraphics.circle(rx - 2.5, ry - 3, 1.3);
                pathGraphics.circle(rx + 2.5, ry - 3, 1.3);
                pathGraphics.fill({ color: 0xff8fb1, alpha: 0.95 });
              }
            }

            // Pulsing entrance beacon
            const finalDest = waypoints[waypoints.length - 1];
            const ringR = 10 + 3 * Math.sin(now * 0.008);
            pathGraphics.circle(finalDest.x, finalDest.y, ringR);
            pathGraphics.fill({ color: 0x5a4fe8, alpha: 0.25 });
            pathGraphics.circle(finalDest.x, finalDest.y, 7);
            pathGraphics.fill({ color: 0x5a4fe8, alpha: 0.95 });
            pathGraphics.circle(finalDest.x, finalDest.y, 3);
            pathGraphics.fill({ color: 0xfffdf9, alpha: 1 });
          }

          // ==========================================
          // 5. CAMERA FOLLOW / FLY-TO WITH FULL-BLEED COVER CLAMP (Case 003)
          // ==========================================
          const desiredCamX = cameraRef.current.targetX ?? playerPos.x;
          const desiredCamY = cameraRef.current.targetY ?? playerPos.y;
          cameraRef.current.x += (desiredCamX - cameraRef.current.x) * 0.14;
          cameraRef.current.y += (desiredCamY - cameraRef.current.y) * 0.14;

          const clamped = computeClampedWorldPosition(
            app.screen.width,
            app.screen.height,
            cameraRef.current.x,
            cameraRef.current.y,
            cameraRef.current.zoom
          );
          cameraRef.current.zoom = clamped.effectiveZoom;
          world.scale.set(clamped.effectiveZoom);
          world.x = clamped.x;
          world.y = clamped.y;

          // ==========================================
          // 6. THROTTLED HUD SYNC (<= 2 Hz)
          // ==========================================
          if (now - lastHudSync > 500) {
            lastHudSync = now;

            // Sync global walk progress bar when walking a global route
            if (storeState.demoMode && isGlobalWalk && storeState.activeRoute && activeRouteTotalPxRef.current > 0) {
              const ratio = Math.min(1, walkedPxRef.current / activeRouteTotalPxRef.current);
              const distM = ratio * storeState.activeRoute.totalDistanceM;
              const nearestId = storeState.currentBlockId;
              syncWalkProgress(distM, nearestId);
            }

            // Detect nearest building entrance for subtle area badge & [E] inspect
            let closest: PixelBuildingDef | null = null;
            let closestDist = Infinity;
            for (const b of PIXEL_BUILDINGS) {
              const d = Math.hypot(playerPos.x - b.entranceX, playerPos.y - b.entranceY);
              if (d < closestDist) {
                closestDist = d;
                closest = b;
              }
            }
            if (closest) {
              setCurrentAreaName(closest.name.toUpperCase());
            }
            setNearbyBuilding(closest && closestDist < 42 ? closest : null);
          }
        });
      } catch (err) {
        console.error('Failed to initialize Pixi Canvas:', err);
      }
    })();

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        (document.activeElement.tagName === 'INPUT' ||
          document.activeElement.tagName === 'TEXTAREA')
      ) {
        return;
      }
      keysPressedRef.current[e.code] = true;
      if (e.key === 'Shift' || e.code === 'KeyB') {
        isSprintingRef.current = true;
        setIsSprinting(true);
      }
      if (e.code === 'KeyE' && nearbyBuildingRef.current) {
        handleSelectMapBuilding(nearbyBuildingRef.current);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current[e.code] = false;
      if (e.key === 'Shift' || e.code === 'KeyB') {
        isSprintingRef.current = false;
        setIsSprinting(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      isCancelled = true;
      if (resizeObserver) resizeObserver.disconnect();
      if (wheelHandler && app.canvas) {
        app.canvas.removeEventListener('wheel', wheelHandler);
      }
      if (canvasPointerDown && app.canvas) {
        app.canvas.removeEventListener('pointerdown', canvasPointerDown);
      }
      if (canvasPointerMove && app.canvas) {
        app.canvas.removeEventListener('pointermove', canvasPointerMove);
      }
      if (canvasPointerUp && app.canvas) {
        app.canvas.removeEventListener('pointerup', canvasPointerUp);
        app.canvas.removeEventListener('pointercancel', canvasPointerUp);
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      if (appRef.current) {
        try {
          if (appRef.current.renderer) {
            appRef.current.destroy(true, { children: true });
          }
        } catch {
          // ignore
        }
        appRef.current = null;
      }
    };
  }, [
    handleSelectMapBuilding,
    triggerArrival,
    syncWalkProgress,
    getCachedPlayerTexture,
    getCachedPetTexture,
    triggerPetEmote,
  ]);

  const handleVirtualDpad = useCallback((dir: PixelDirection, pressed: boolean) => {
    const keyMap: Record<PixelDirection, string> = {
      up: 'ArrowUp',
      down: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
    };
    keysPressedRef.current[keyMap[dir]] = pressed;
  }, []);

  const changeZoom = (delta: number) => {
    // Case 003: Clamp zoom >= cover-fit minimum so empty background never shows
    const screenW = appRef.current?.screen.width ?? window.innerWidth;
    const screenH = appRef.current?.screen.height ?? window.innerHeight;
    const minZoom = computeMinCoverZoom(screenW, screenH);
    cameraRef.current.zoom = Math.min(
      MAX_MAP_ZOOM,
      Math.max(minZoom, cameraRef.current.zoom + delta)
    );
  };

  const centerOnPlayer = () => {
    cameraRef.current.targetX = null;
    cameraRef.current.targetY = null;
  };

  const showDpad = demoMode && uiMode === 'explore' && activeSheet === 'none' && !local2DWalk;

  const dpadPointerProps = (dir: PixelDirection) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      handleVirtualDpad(dir, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      handleVirtualDpad(dir, false);
    },
    onPointerCancel: () => handleVirtualDpad(dir, false),
  });

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-[#2B7A3B]">
      {/* Pixi Canvas Mount Target (touch-none ensures native mobile pan & 2-finger pinch-to-zoom) */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* Top-Left Sector & Companion Status Pills (Soft Diorama flat surfaces, zero blur, safe-area aware) */}
      <div className="pointer-events-none absolute top-[calc(4rem+env(safe-area-inset-top,0px))] left-[max(0.75rem,env(safe-area-inset-left,0px))] z-20 flex flex-col gap-1.5 sm:gap-2 max-w-[calc(100vw-5.5rem)]">
        <div className="pointer-events-auto inline-flex items-center gap-2 self-start rounded-full bg-[#FFFDF9] px-3 py-1.5 border border-[#1D2440]/10 shadow-pill">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#16A34A]" />
          <span className="truncate font-display text-xs font-semibold text-[#1D2440] tracking-wide">
            {currentAreaName}
          </span>
        </div>

        <button
          type="button"
          onClick={() => triggerPetEmote('heart')}
          className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 self-start rounded-full bg-[#FFFDF9] px-3 py-1 border border-[#1D2440]/10 shadow-pill hover:bg-[#F2F1FE] active:scale-95 transition-transform"
        >
          <PawPrint className="h-3.5 w-3.5 shrink-0 text-[#5A4FE8]" />
          <span className="truncate text-xs font-bold text-[#1D2440]">
            {profile.petName || 'Mochi'}
          </span>
          <span className="hidden xs:inline sm:inline text-[11px] font-medium text-[#5B6384]">
            Following
          </span>
        </button>
      </div>

      {/* Top-Right Map & Character Controls (44x44 touch targets, flat Soft Diorama, safe-area aware) */}
      <div className="absolute top-[calc(4rem+env(safe-area-inset-top,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] z-20 flex flex-col gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={onOpenStudio}
          title="Character & Pet Studio"
          aria-label="Open Character & Pet Studio"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5A4FE8] text-white shadow-pill hover:bg-[#483DD4] active:scale-95 transition-transform"
        >
          <Sparkles className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => changeZoom(0.25)}
          title="Zoom In"
          aria-label="Zoom In"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFFDF9] text-[#1D2440] border border-[#1D2440]/10 shadow-pill hover:bg-[#F2F1FE] active:scale-95 transition-transform"
        >
          <ZoomIn className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => changeZoom(-0.25)}
          title="Zoom Out"
          aria-label="Zoom Out"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFFDF9] text-[#1D2440] border border-[#1D2440]/10 shadow-pill hover:bg-[#F2F1FE] active:scale-95 transition-transform"
        >
          <ZoomOut className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={centerOnPlayer}
          title="Center on Character"
          aria-label="Center on Character"
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFFDF9] text-[#5A4FE8] border border-[#1D2440]/10 shadow-pill hover:bg-[#F2F1FE] active:scale-95 transition-transform"
        >
          <Compass className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            isSprintingRef.current = !isSprintingRef.current;
            setIsSprinting(isSprintingRef.current);
          }}
          title="Toggle Run Speed (Shift)"
          aria-label="Toggle Run Speed"
          className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-pill active:scale-95 transition-all ${
            isSprinting
              ? 'bg-[#5A4FE8] text-white border-[#5A4FE8]'
              : 'bg-[#FFFDF9] text-[#1D2440] border-[#1D2440]/10 hover:bg-[#F2F1FE]'
          }`}
        >
          <Zap className="h-5 w-5" />
        </button>
      </div>

      {/* Nearby Entrance Quick Prompt */}
      {nearbyBuilding && !local2DWalk && uiMode === 'explore' && activeSheet === 'none' && (
        <div className="pointer-events-none absolute top-[calc(8.5rem+env(safe-area-inset-top,0px))] left-1/2 -translate-x-1/2 z-20 max-w-[calc(100vw-7.5rem)]">
          <button
            type="button"
            onClick={() => handleSelectMapBuilding(nearbyBuilding)}
            className="pointer-events-auto inline-flex min-h-[38px] items-center gap-2 rounded-full bg-[#FFFDF9] px-3.5 py-1.5 border border-[#1D2440]/10 shadow-pill hover:bg-[#F2F1FE] active:scale-95 transition-transform"
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#5A4FE8]" />
            <span className="truncate font-display text-xs font-semibold text-[#1D2440]">
              {nearbyBuilding.name}
            </span>
            <span className="shrink-0 rounded-full bg-[#5A4FE8] px-2 py-0.5 text-[10px] font-bold text-white">
              Go
            </span>
          </button>
        </div>
      )}

      {/* Virtual D-Pad (auto-hides during sheets/walk cards so it never overlaps mobile HUDs) */}
      {showDpad && (
        <div className="pointer-events-auto fixed bottom-[calc(10.75rem+env(safe-area-inset-bottom,0px))] left-[max(0.75rem,env(safe-area-inset-left,0px))] md:bottom-6 md:left-5 z-20 touch-none">
          <div className="relative h-28 w-28 rounded-full bg-[#FFFDF9] border border-[#1D2440]/10 shadow-pill p-1.5 touch-none">
            <button
              type="button"
              aria-label="Walk North"
              {...dpadPointerProps('up')}
              className="absolute top-1 left-9 flex h-9 w-10 items-center justify-center rounded-t-xl bg-[#F7F4EC] text-[#1D2440] touch-none active:bg-[#E4E1FD] active:text-[#5A4FE8]"
            >
              <ChevronUp className="h-4 w-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              aria-label="Walk South"
              {...dpadPointerProps('down')}
              className="absolute bottom-1 left-9 flex h-9 w-10 items-center justify-center rounded-b-xl bg-[#F7F4EC] text-[#1D2440] touch-none active:bg-[#E4E1FD] active:text-[#5A4FE8]"
            >
              <ChevronDown className="h-4 w-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              aria-label="Walk West"
              {...dpadPointerProps('left')}
              className="absolute top-9 left-1 flex h-10 w-9 items-center justify-center rounded-l-xl bg-[#F7F4EC] text-[#1D2440] touch-none active:bg-[#E4E1FD] active:text-[#5A4FE8]"
            >
              <ChevronLeft className="h-4 w-4 stroke-[2.5]" />
            </button>
            <button
              type="button"
              aria-label="Walk East"
              {...dpadPointerProps('right')}
              className="absolute top-9 right-1 flex h-10 w-9 items-center justify-center rounded-r-xl bg-[#F7F4EC] text-[#1D2440] touch-none active:bg-[#E4E1FD] active:text-[#5A4FE8]"
            >
              <ChevronRight className="h-4 w-4 stroke-[2.5]" />
            </button>
            <div className="pointer-events-none absolute top-9 left-9 flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFDF9]">
              <Footprints className="h-4 w-4 text-[#5A4FE8]" />
            </div>
          </div>
        </div>
      )}

      {/* Local 2D Destination / Walk / Arrival Card (for 2D-only map buildings like Cricket, Football, Parking, Canteen, Basketball) */}
      {local2DWalk && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[430px] flex-col justify-end px-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
          {local2DWalk.phase === 'preview' && (
            <div className="pointer-events-auto rounded-[28px] bg-[#FFFDF9] p-5 border border-[#1D2440]/10 shadow-sheet">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold text-[#1D2440]"
                    style={{ backgroundColor: local2DWalk.building.color }}
                  >
                    <MapPin className="h-3 w-3" />
                    {local2DWalk.building.category}
                  </span>
                  <h2 className="mt-1.5 font-display text-xl font-semibold text-[#1D2440]">
                    {local2DWalk.building.name}
                  </h2>
                  <p className="mt-0.5 text-sm text-[#5B6384]">
                    {local2DWalk.route.distanceM} m · ~{local2DWalk.route.estimatedMinutes} min walk
                  </p>
                </div>
                <button
                  type="button"
                  onClick={stopLocal2DWalk}
                  aria-label="Close destination card"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F4EC] text-[#1D2440] hover:bg-[#E4E1FD]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 flex gap-2">
                {demoMode ? (
                  <button
                    type="button"
                    onClick={() => teleportTo2DBuilding(local2DWalk.building)}
                    className="min-h-[44px] flex-1 rounded-2xl bg-[#F7F4EC] px-3 font-sans text-xs font-bold text-[#1D2440] hover:bg-[#E4E1FD]"
                  >
                    I&apos;m Here
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopLocal2DWalk}
                    className="min-h-[44px] flex-1 rounded-2xl bg-[#F7F4EC] font-sans text-sm font-bold text-[#1D2440] hover:bg-[#E4E1FD]"
                  >
                    Back
                  </button>
                )}
                <button
                  type="button"
                  onClick={startLocal2DWalk}
                  className="min-h-[44px] flex-[1.7] inline-flex items-center justify-center gap-2 rounded-2xl bg-[#5A4FE8] font-sans text-sm font-bold text-white hover:bg-[#483DD4] active:scale-[0.98]"
                >
                  <Navigation className="h-4 w-4" />
                  <span>Let&apos;s Go</span>
                </button>
              </div>
            </div>
          )}

          {local2DWalk.phase === 'walk' && (
            <div className="pointer-events-auto rounded-[28px] bg-[#FFFDF9] p-4 border border-[#1D2440]/10 shadow-sheet">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-display text-base font-semibold text-[#1D2440]">
                    Walking to {local2DWalk.building.name}
                  </div>
                  <div className="text-xs font-medium text-[#5B6384]">
                    {local2DWalk.route.distanceM} m · ~{local2DWalk.route.estimatedMinutes} min · est.{' '}
                    {Math.max(10, Math.round(local2DWalk.route.distanceM / 0.74))} steps
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopLocal2DWalk}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-2xl bg-[#FFEBEB] px-4 font-sans text-xs font-bold text-[#9E2222]"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              </div>
            </div>
          )}

          {local2DWalk.phase === 'arrived' && (
            <div className="pointer-events-auto rounded-[28px] bg-[#FFFDF9] p-5 text-center border border-[#1D2440]/10 shadow-sheet">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E8F8EE] text-[#18633A]">
                <PartyPopper className="h-6 w-6" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold text-[#1D2440]">
                You made it to {local2DWalk.building.shortLabel}!
              </h2>
              <p className="mt-1 text-sm text-[#5B6384]">
                {profile.petName || 'Mochi'} walked {local2DWalk.route.distanceM} m right beside you.
              </p>
              <button
                type="button"
                onClick={stopLocal2DWalk}
                className="mt-4 min-h-[44px] w-full rounded-2xl bg-[#5A4FE8] font-sans text-sm font-bold text-white hover:bg-[#483DD4]"
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
