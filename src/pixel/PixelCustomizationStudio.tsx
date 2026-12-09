import { Check, Dice5, PawPrint, Sparkles, User, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useCampusStore } from '../store/useCampusStore';
import { PixelPetGenerator } from './pixelPetGenerator';
import { getSpriteSheetUrl, PixelSpriteGenerator } from './pixelSpriteGenerator';
import {
  PIXEL_AVATAR_PRESETS,
  PIXEL_OUTFIT_TONES,
  PixelAnimState,
  PixelAvatarPreset,
  PixelCharacterConfig,
  PixelDirection,
  PixelOutfitTone,
  PixelPetSpecies,
  profileToPixelConfig,
} from './types';

export interface PixelCustomizationStudioProps {
  isOpen: boolean;
  onClose: () => void;
}

const PETS: Array<{ id: PixelPetSpecies; label: string; tagline: string }> = [
  { id: 'dog', label: 'Pian the Dog', tagline: 'Loyal floppy-eared campus buddy' },
  { id: 'cat', label: 'Blushy the Cat', tagline: 'Curious pink-eared companion' },
  { id: 'bunny', label: 'Willow the Bunny', tagline: 'Bouncy long-eared explorer' },
];

export const PixelCustomizationStudio: React.FC<PixelCustomizationStudioProps> = ({
  isOpen,
  onClose,
}) => {
  const profile = useCampusStore((s) => s.profile);
  const updateProfile = useCampusStore((s) => s.updateProfile);

  const [config, setConfig] = useState<PixelCharacterConfig>(() =>
    profileToPixelConfig(profile)
  );
  const [activeTab, setActiveTab] = useState<'character' | 'pet'>('character');
  const [previewDir, setPreviewDir] = useState<PixelDirection>('down');
  const [previewAnim, setPreviewAnim] = useState<PixelAnimState>('walk');
  const [, setSheetRevision] = useState(0);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (isOpen) {
      setConfig(profileToPixelConfig(profile));
      PixelSpriteGenerator.preloadAllSheets();
      return PixelSpriteGenerator.subscribeSheetsReady(() => {
        setSheetRevision((r) => r + 1);
      });
    }
  }, [isOpen, profile]);

  // Live 4x crisp pixel-art preview loop
  useEffect(() => {
    if (!isOpen) return;

    let frame = 0;
    let animTimer = 0;
    let isCancelled = false;

    const render = () => {
      if (isCancelled) return;
      const canvas = previewCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          // Warm cream studio ground (flat Soft Diorama surface)
          ctx.fillStyle = '#F7F4EC';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          // Subtle pixel grass pad beneath character + pet
          ctx.fillStyle = '#CDEBC5';
          ctx.beginPath();
          ctx.ellipse(120, 128, 86, 18, 0, 0, Math.PI * 2);
          ctx.fill();

          const charFrame = PixelSpriteGenerator.renderFrame(
            config,
            previewDir,
            previewAnim,
            frame
          );
          ctx.drawImage(charFrame, 34, 14, 120, 120);

          const petFrame = PixelPetGenerator.renderPetFrame(
            config.petSpecies,
            previewDir,
            previewAnim === 'walk' ? 'walk' : previewAnim === 'celebrate' ? 'celebrate' : 'idle',
            frame
          );
          ctx.drawImage(petFrame, 154, 68, 66, 66);
        }
      }

      animTimer += 1;
      if (animTimer % 9 === 0) {
        frame = (frame + 1) % 4;
      }
      requestAnimationFrame(render);
    };

    const handle = requestAnimationFrame(render);
    return () => {
      isCancelled = true;
      cancelAnimationFrame(handle);
    };
  }, [isOpen, config, previewDir, previewAnim]);

  if (!isOpen) return null;

  const selectPreset = (presetId: PixelAvatarPreset) => {
    const presetMeta = PIXEL_AVATAR_PRESETS.find((p) => p.id === presetId);
    setConfig((prev) => ({
      ...prev,
      avatarPreset: presetId,
      hairStyle: presetMeta?.defaultHairStyle ?? prev.hairStyle,
    }));
  };

  const selectTone = (toneId: PixelOutfitTone) => {
    const toneMeta = PIXEL_OUTFIT_TONES.find((t) => t.id === toneId);
    setConfig((prev) => ({
      ...prev,
      outfitTone: toneId,
      shirtColor: toneMeta?.hex ?? prev.shirtColor,
      shoesColor: toneMeta?.hex ?? prev.shoesColor,
    }));
  };

  const randomize = () => {
    const randomPreset =
      PIXEL_AVATAR_PRESETS[Math.floor(Math.random() * PIXEL_AVATAR_PRESETS.length)];
    const randomTone =
      PIXEL_OUTFIT_TONES[Math.floor(Math.random() * PIXEL_OUTFIT_TONES.length)];
    const randomPet = PETS[Math.floor(Math.random() * PETS.length)];
    setConfig((prev) => ({
      ...prev,
      avatarPreset: randomPreset.id,
      hairStyle: randomPreset.defaultHairStyle,
      outfitTone: randomTone.id,
      shirtColor: randomTone.hex,
      shoesColor: randomTone.hex,
      petSpecies: randomPet.id,
    }));
  };

  const handleSave = () => {
    const isFemale = config.avatarPreset.startsWith('girl_');
    updateProfile({
      avatarGender: isFemale ? 'women' : 'men',
      pixelAvatarPreset: config.avatarPreset,
      pixelOutfitTone: config.outfitTone,
      hairStyle: config.hairStyle as any,
      outfitColor: config.shirtColor,
      petSpecies: config.petSpecies,
      petName: config.petName,
      onboardingComplete: true,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Character & Pet Studio"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1D2440]/35 p-0 sm:p-4"
    >
      <div className="relative flex w-full max-w-[430px] max-h-[90dvh] flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px] bg-[#FFFDF9] border border-[#1D2440]/10 shadow-sheet">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1D2440]/[0.07] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F2F1FE] text-[#5A4FE8]">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1D2440]">
                My Campus Character
              </h2>
              <p className="text-xs font-medium text-[#5B6384]">
                Pick your 2D character, shirt color &amp; pet
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character studio"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F7F4EC] text-[#1D2440] hover:bg-[#E4E1FD]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Live 4x Animated Preview */}
          <div className="flex flex-col items-center rounded-2xl bg-[#F7F4EC] p-3">
            <canvas
              ref={previewCanvasRef}
              width={240}
              height={148}
              className="h-[148px] w-[240px] rounded-xl"
              style={{ imageRendering: 'pixelated' }}
            />

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
              <div className="flex items-center rounded-xl bg-[#FFFDF9] p-1 border border-[#1D2440]/10">
                {(['down', 'left', 'up', 'right'] as PixelDirection[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setPreviewDir(d)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                      previewDir === d
                        ? 'bg-[#5A4FE8] text-white'
                        : 'text-[#5B6384] hover:text-[#1D2440]'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>

              <div className="flex items-center rounded-xl bg-[#FFFDF9] p-1 border border-[#1D2440]/10">
                {(['idle', 'walk', 'celebrate'] as PixelAnimState[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => setPreviewAnim(a)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition-colors ${
                      previewAnim === a
                        ? 'bg-[#5A4FE8] text-white'
                        : 'text-[#5B6384] hover:text-[#1D2440]'
                    }`}
                  >
                    {a}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={randomize}
                title="Randomize Character"
                aria-label="Randomize Character"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFFDF9] text-[#5A4FE8] border border-[#1D2440]/10 hover:bg-[#F2F1FE]"
              >
                <Dice5 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 2 Clean Tabs: Character | Pet */}
          <div className="flex border-b border-[#1D2440]/[0.08]">
            <button
              type="button"
              onClick={() => setActiveTab('character')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 pb-2.5 text-sm font-bold border-b-2 transition-colors ${
                activeTab === 'character'
                  ? 'border-[#5A4FE8] text-[#5A4FE8]'
                  : 'border-transparent text-[#5B6384] hover:text-[#1D2440]'
              }`}
            >
              <User className="h-4 w-4" />
              <span>Character</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('pet')}
              className={`flex-1 inline-flex items-center justify-center gap-1.5 pb-2.5 text-sm font-bold border-b-2 transition-colors ${
                activeTab === 'pet'
                  ? 'border-[#5A4FE8] text-[#5A4FE8]'
                  : 'border-transparent text-[#5B6384] hover:text-[#1D2440]'
              }`}
            >
              <PawPrint className="h-4 w-4" />
              <span>Pet Buddy</span>
            </button>
          </div>

          {activeTab === 'character' && (
            <div className="flex flex-col gap-4">
              {/* 4 Final Character Designs Grid */}
              <div>
                <div className="mb-2 text-[13px] font-bold text-[#1D2440]">
                  Character Look
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {PIXEL_AVATAR_PRESETS.map((preset) => {
                    const selected = config.avatarPreset === preset.id;
                    const spriteUrl = getSpriteSheetUrl(preset.id, config.outfitTone);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => selectPreset(preset.id)}
                        className={`flex items-center gap-2.5 rounded-2xl p-2.5 text-left transition-colors ${
                          selected
                            ? 'bg-[#E4E1FD] text-[#1D2440] ring-2 ring-[#5A4FE8]'
                            : 'bg-[#F7F4EC] text-[#1D2440] hover:bg-[#F2F1FE]'
                        }`}
                      >
                        {/* Cropped Front-View Pixel Art Sprite Thumbnail (frame 0 of 4-frame 128x32 strip) */}
                        <span
                          className="block h-12 w-12 shrink-0 rounded-xl bg-[#FFFDF9]"
                          style={{
                            backgroundImage: `url(${spriteUrl})`,
                            backgroundSize: '192px 48px',
                            backgroundPosition: '0px 0px',
                            backgroundRepeat: 'no-repeat',
                            imageRendering: 'pixelated',
                          }}
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#1D2440]">
                            {preset.label}
                          </div>
                          <div className="truncate text-[11px] font-medium text-[#5B6384]">
                            {preset.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3 Signature Outfit Colors (Blue, Green, Red) */}
              <div>
                <div className="mb-2 text-[13px] font-bold text-[#1D2440]">
                  Outfit Color
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PIXEL_OUTFIT_TONES.map((tone) => {
                    const selected = config.outfitTone === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => selectTone(tone.id)}
                        className={`flex min-h-[44px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-bold transition-colors ${
                          selected
                            ? 'bg-[#E4E1FD] text-[#382EB8] ring-2 ring-[#5A4FE8]'
                            : 'bg-[#F7F4EC] text-[#1D2440] hover:bg-[#F2F1FE]'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-[#1D2440]/20"
                          style={{ backgroundColor: tone.hex }}
                        />
                        <span>{tone.label.split(' ')[1]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'pet' && (
            <div className="flex flex-col gap-4">
              <div>
                <div className="mb-2 text-[13px] font-bold text-[#1D2440]">
                  Choose Pet Companion
                </div>
                <div className="divide-y divide-[#1D2440]/[0.07]">
                  {PETS.map((p) => {
                    const selected = config.petSpecies === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setConfig({ ...config, petSpecies: p.id })}
                        className={`flex w-full items-center justify-between py-3 px-2 text-left rounded-xl transition-colors ${
                          selected ? 'bg-[#F2F1FE]' : 'hover:bg-[#F7F4EC]'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-[#1D2440]">{p.label}</div>
                          <div className="text-xs font-medium text-[#5B6384]">{p.tagline}</div>
                        </div>
                        {selected && <Check className="h-5 w-5 text-[#5A4FE8]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="pixel-pet-name-input"
                  className="mb-1 block text-[13px] font-bold text-[#1D2440]"
                >
                  Pet Name
                </label>
                <input
                  id="pixel-pet-name-input"
                  type="text"
                  value={config.petName}
                  maxLength={16}
                  onChange={(e) => setConfig({ ...config, petName: e.target.value })}
                  placeholder="e.g. Mochi"
                  className="min-h-[44px] w-full rounded-2xl bg-[#F7F4EC] px-3.5 text-sm font-medium text-[#1D2440] border border-[#1D2440]/10 focus:outline-none focus:border-[#5A4FE8]"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer Primary CTA */}
        <div className="flex items-center gap-2.5 border-t border-[#1D2440]/[0.07] px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-2xl bg-[#F7F4EC] px-4 text-sm font-bold text-[#1D2440] hover:bg-[#E4E1FD]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#5A4FE8] px-5 text-sm font-bold text-white hover:bg-[#483DD4] active:scale-[0.98]"
          >
            <Check className="h-4 w-4" />
            <span>Looks good</span>
          </button>
        </div>
      </div>
    </div>
  );
};
