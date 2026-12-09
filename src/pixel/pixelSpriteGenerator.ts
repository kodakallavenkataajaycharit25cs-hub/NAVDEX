import {
  PIXEL_AVATAR_PRESETS,
  PIXEL_OUTFIT_TONES,
  PixelAnimState,
  PixelAvatarPreset,
  PixelCharacterConfig,
  PixelDirection,
  PixelOutfitTone,
} from './types';

export const SPRITE_FRAME_SIZE = 32;

const DIR_INDEX: Record<PixelDirection, number> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3,
};

export function getSpriteSheetKey(preset: PixelAvatarPreset, tone: PixelOutfitTone): string {
  return `${preset}_${tone}`;
}

export function getSpriteSheetUrl(preset: PixelAvatarPreset, tone: PixelOutfitTone): string {
  return `/assets/sprites/${preset}_${tone}.png`;
}

export class PixelSpriteGenerator {
  private static canvasCache = new Map<string, HTMLCanvasElement>();
  private static loadedSheets = new Map<string, HTMLImageElement>();
  private static loadingStarted = false;
  private static readyListeners = new Set<() => void>();
  private static sheetVersion = 0;

  /**
   * Preloads all 12 artist-designed 4-direction sprite sheets (4 styles x 3 colors).
   * Fires registered listeners as sheets become available so PixiJS textures refresh cleanly.
   */
  public static preloadAllSheets(): void {
    if (this.loadingStarted || typeof window === 'undefined' || typeof Image === 'undefined') {
      return;
    }
    this.loadingStarted = true;

    for (const preset of PIXEL_AVATAR_PRESETS) {
      for (const tone of PIXEL_OUTFIT_TONES) {
        const key = getSpriteSheetKey(preset.id, tone.id);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.loadedSheets.set(key, img);
          this.sheetVersion += 1;
          this.canvasCache.clear();
          this.readyListeners.forEach((cb) => cb());
        };
        img.src = getSpriteSheetUrl(preset.id, tone.id);
      }
    }
  }

  public static getSheetVersion(): number {
    return this.sheetVersion;
  }

  public static isSheetLoaded(preset: PixelAvatarPreset, tone: PixelOutfitTone): boolean {
    return this.loadedSheets.has(getSpriteSheetKey(preset, tone));
  }

  public static subscribeSheetsReady(cb: () => void): () => void {
    this.readyListeners.add(cb);
    return () => {
      this.readyListeners.delete(cb);
    };
  }

  /**
   * Renders a crisp 32x32 pixel frame for the selected character design,
   * direction, animation state, and frame index (0..3).
   */
  public static renderFrame(
    config: PixelCharacterConfig,
    direction: PixelDirection,
    anim: PixelAnimState,
    frameIndex: number
  ): HTMLCanvasElement {
    this.preloadAllSheets();

    const preset = config.avatarPreset || 'boy_short';
    const tone = config.outfitTone || 'blue';
    const sheetKey = getSpriteSheetKey(preset, tone);
    const hasSheet = this.loadedSheets.has(sheetKey);

    const key = `${this.sheetVersion}_${sheetKey}_${hasSheet ? 'art' : 'fb'}_${config.shirtColor}_${direction}_${anim}_${frameIndex}`;
    const cached = this.canvasCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_FRAME_SIZE;
    canvas.height = SPRITE_FRAME_SIZE;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const sheet = this.loadedSheets.get(sheetKey);
    if (sheet && sheet.complete && sheet.naturalWidth >= 128) {
      this.drawFromArtistSheet(ctx, sheet, direction, anim, frameIndex);
    } else {
      this.drawFallbackSprite(ctx, config, direction, anim, frameIndex);
    }

    this.canvasCache.set(key, canvas);
    return canvas;
  }

  /**
   * Blits the exact artist-designed sprite from the 128x32 4-direction sheet
   * and applies clean pixel-art walk stride, idle breathing, shadow, and celebrate hop.
   */
  private static drawFromArtistSheet(
    ctx: CanvasRenderingContext2D,
    sheet: HTMLImageElement,
    dir: PixelDirection,
    anim: PixelAnimState,
    frame: number
  ): void {
    const srcX = DIR_INDEX[dir] * SPRITE_FRAME_SIZE;
    const step = frame % 4;

    // 1. Crisp elliptical contact shadow under feet
    const isJump = anim === 'celebrate' && frame % 2 === 1;
    ctx.fillStyle = isJump ? 'rgba(20, 32, 24, 0.22)' : 'rgba(20, 32, 24, 0.36)';
    ctx.beginPath();
    ctx.ellipse(16, 30, isJump ? 6 : 8, isJump ? 1.5 : 2.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Compute clean pixel-grid animation offsets
    let bodyY = 0;
    if (anim === 'walk') {
      bodyY = step === 1 || step === 3 ? -1 : 0;
    } else if (anim === 'celebrate') {
      bodyY = frame % 2 === 1 ? -3 : 0;
    } else if (anim === 'sit') {
      bodyY = 2;
    }

    if (anim === 'walk' && (step === 1 || step === 3)) {
      // Split upper body (rows 0..23) and lower legs (rows 24..31) for authentic RPG stride!
      const legSplitY = 24;
      const legH = SPRITE_FRAME_SIZE - legSplitY;

      // Upper body with gentle 1px bounce
      ctx.drawImage(
        sheet,
        srcX,
        0,
        SPRITE_FRAME_SIZE,
        legSplitY,
        0,
        bodyY,
        SPRITE_FRAME_SIZE,
        legSplitY
      );

      if (dir === 'down' || dir === 'up') {
        // Alternate lifting left leg (step 1) and right leg (step 3) by 1px
        const leftShiftY = step === 1 ? -1 : 0;
        const rightShiftY = step === 3 ? -1 : 0;

        // Left half of legs (x: 0..15)
        ctx.drawImage(
          sheet,
          srcX,
          legSplitY,
          16,
          legH,
          0,
          legSplitY + leftShiftY,
          16,
          legH
        );
        // Right half of legs (x: 16..31)
        ctx.drawImage(
          sheet,
          srcX + 16,
          legSplitY,
          16,
          legH,
          16,
          legSplitY + rightShiftY,
          16,
          legH
        );
      } else {
        // Side profile: subtle forward/back leg swing (1px horizontal stride)
        const strideX = step === 1 ? 1 : -1;
        ctx.drawImage(
          sheet,
          srcX,
          legSplitY,
          SPRITE_FRAME_SIZE,
          legH,
          strideX,
          legSplitY,
          SPRITE_FRAME_SIZE,
          legH
        );
      }
    } else {
      // Neutral / idle / celebrate frame
      ctx.drawImage(
        sheet,
        srcX,
        0,
        SPRITE_FRAME_SIZE,
        SPRITE_FRAME_SIZE,
        0,
        bodyY,
        SPRITE_FRAME_SIZE,
        SPRITE_FRAME_SIZE
      );
    }

    // 3. Golden celebration sparkles on arrival
    if (anim === 'celebrate' && frame % 2 === 1) {
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(3, 4, 3, 1);
      ctx.fillRect(4, 3, 1, 3);
      ctx.fillRect(26, 2, 3, 1);
      ctx.fillRect(27, 1, 1, 3);
    }
  }

  /**
   * Minimal clean chibi fallback used only while PNGs load or in headless Node tests.
   */
  private static drawFallbackSprite(
    ctx: CanvasRenderingContext2D,
    config: PixelCharacterConfig,
    dir: PixelDirection,
    anim: PixelAnimState,
    frame: number
  ): void {
    const bobY = anim === 'walk' && frame % 2 === 1 ? -1 : 0;
    const toneColor =
      config.outfitTone === 'red'
        ? '#DC2626'
        : config.outfitTone === 'green'
          ? '#16A34A'
          : '#2563EB';
    const outline = '#121014';

    // Shadow
    ctx.fillStyle = 'rgba(20, 32, 24, 0.35)';
    ctx.beginPath();
    ctx.ellipse(16, 30, 7, 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs & pants
    ctx.fillStyle = outline;
    ctx.fillRect(10, 22 + bobY, 12, 9);
    ctx.fillStyle = '#5B606B';
    ctx.fillRect(11, 23 + bobY, 4, 6);
    ctx.fillRect(17, 23 + bobY, 4, 6);
    ctx.fillStyle = toneColor;
    ctx.fillRect(11, 28 + bobY, 4, 2);
    ctx.fillRect(17, 28 + bobY, 4, 2);

    // Shirt
    ctx.fillStyle = outline;
    ctx.fillRect(9, 15 + bobY, 14, 8);
    ctx.fillStyle = toneColor;
    ctx.fillRect(10, 16 + bobY, 12, 6);

    // Head & brown hair matching final designs
    ctx.fillStyle = outline;
    ctx.fillRect(8, 3 + bobY, 16, 13);
    ctx.fillStyle = '#5E341A';
    ctx.fillRect(9, 4 + bobY, 14, 6);
    ctx.fillStyle = config.skinTone || '#F8D4B4';
    if (dir === 'up') {
      ctx.fillStyle = '#5E341A';
      ctx.fillRect(9, 10 + bobY, 14, 5);
    } else {
      ctx.fillRect(9, 10 + bobY, 14, 5);
      ctx.fillStyle = outline;
      ctx.fillRect(12, 11 + bobY, 2, 3);
      ctx.fillRect(18, 11 + bobY, 2, 3);
    }
  }
}
