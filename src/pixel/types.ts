export type PixelDirection = 'down' | 'up' | 'left' | 'right';
export type PixelAnimState = 'idle' | 'walk' | 'celebrate' | 'sit';

export type PixelAvatarPreset =
  | 'boy_short'
  | 'boy_messy'
  | 'boy_curtain'
  | 'girl_long'
  | 'girl_bob'
  | 'girl_ponytail';
export type PixelOutfitTone = 'blue' | 'green' | 'red';

export type PixelBodyStyle = 'normal' | 'petite';

export type PixelHairStyle =
  | 'crop'
  | 'pompadour'
  | 'spiky'
  | 'buzz'
  | 'bob'
  | 'ponytail'
  | 'wavy'
  | 'buns'
  | 'curly'
  | 'messy';

export type PixelTopStyle = 'tshirt' | 'hoodie' | 'jacket' | 'shirt';
export type PixelPantsStyle = 'jeans' | 'shorts' | 'slacks' | 'skirt';
export type PixelShoesStyle = 'sneakers' | 'boots' | 'sandals';
export type PixelHatStyle = 'none' | 'cap' | 'beanie' | 'headphones' | 'glasses' | 'sprout';
export type PixelBackpackStyle = 'none' | 'backpack' | 'sling';
export type PixelPetSpecies = 'dog' | 'cat' | 'bunny';
export type PixelPetState = 'follow' | 'idle' | 'walk' | 'run' | 'sit' | 'celebrate';

export interface PixelCharacterConfig {
  avatarPreset: PixelAvatarPreset;
  outfitTone: PixelOutfitTone;
  body: PixelBodyStyle;
  skinTone: string;
  hairStyle: PixelHairStyle;
  hairColor: string;
  shirtStyle: PixelTopStyle;
  shirtColor: string;
  pantsStyle: PixelPantsStyle;
  pantsColor: string;
  shoesStyle: PixelShoesStyle;
  shoesColor: string;
  accessory: PixelHatStyle;
  accessoryColor: string;
  backpack: PixelBackpackStyle;
  backpackColor: string;
  petSpecies: PixelPetSpecies;
  petName: string;
}

export const PIXEL_AVATAR_PRESETS: Array<{
  id: PixelAvatarPreset;
  label: string;
  subtitle: string;
  defaultHairStyle: PixelHairStyle;
}> = [
  { id: 'boy_short', label: 'Boy · Classic', subtitle: 'Short bangs', defaultHairStyle: 'crop' },
  { id: 'boy_messy', label: 'Boy · Messy', subtitle: 'Fluffy spiked hair', defaultHairStyle: 'spiky' },
  { id: 'boy_curtain', label: 'Boy · Parted', subtitle: 'Middle curtain hair', defaultHairStyle: 'pompadour' },
  { id: 'girl_long', label: 'Girl · Long', subtitle: 'Long flowing waves', defaultHairStyle: 'wavy' },
  { id: 'girl_bob', label: 'Girl · Bob', subtitle: 'Layered shoulder bob', defaultHairStyle: 'bob' },
  { id: 'girl_ponytail', label: 'Girl · Ponytail', subtitle: 'High ponytail + ribbon', defaultHairStyle: 'ponytail' },
];

export const PIXEL_OUTFIT_TONES: Array<{
  id: PixelOutfitTone;
  label: string;
  hex: string;
}> = [
  { id: 'blue', label: 'Campus Blue', hex: '#2563EB' },
  { id: 'green', label: 'Meadow Green', hex: '#16A34A' },
  { id: 'red', label: 'Crimson Red', hex: '#DC2626' },
];

export const DEFAULT_PIXEL_CONFIG: PixelCharacterConfig = {
  avatarPreset: 'boy_short',
  outfitTone: 'blue',
  body: 'normal',
  skinTone: '#F4C29F',
  hairStyle: 'messy',
  hairColor: '#5E3A24',
  shirtStyle: 'hoodie',
  shirtColor: '#2563EB',
  pantsStyle: 'jeans',
  pantsColor: '#4B5563',
  shoesStyle: 'sneakers',
  shoesColor: '#2563EB',
  accessory: 'none',
  accessoryColor: '#F59E0B',
  backpack: 'none',
  backpackColor: '#E11D48',
  petSpecies: 'dog',
  petName: 'Mochi',
};

function inferOutfitTone(hex?: string): PixelOutfitTone {
  if (!hex) return 'blue';
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 'blue';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (r > g + 35 && r > b + 35) return 'red';
  if (g > r + 25 && g > b + 15) return 'green';
  return 'blue';
}

function inferAvatarPreset(p: any): PixelAvatarPreset {
  if (
    p.pixelAvatarPreset === 'boy_short' ||
    p.pixelAvatarPreset === 'boy_messy' ||
    p.pixelAvatarPreset === 'boy_curtain' ||
    p.pixelAvatarPreset === 'girl_long' ||
    p.pixelAvatarPreset === 'girl_bob' ||
    p.pixelAvatarPreset === 'girl_ponytail'
  ) {
    return p.pixelAvatarPreset;
  }
  if (p.hairStyle === 'ponytail') return 'girl_ponytail';
  if (p.hairStyle === 'bob') return 'girl_bob';
  if (p.hairStyle === 'wavy' || p.hairStyle === 'buns' || p.hairStyle === 'curly') return 'girl_long';
  if (p.hairStyle === 'spiky') return 'boy_messy';
  if (p.hairStyle === 'pompadour') return 'boy_curtain';
  if (p.avatarGender === 'women') return 'girl_long';
  return 'boy_short';
}

export function profileToPixelConfig(profile: any): PixelCharacterConfig {
  const p = profile || {};
  let hair: PixelHairStyle = 'messy';
  if (
    p.hairStyle === 'crop' ||
    p.hairStyle === 'pompadour' ||
    p.hairStyle === 'spiky' ||
    p.hairStyle === 'buzz' ||
    p.hairStyle === 'bob' ||
    p.hairStyle === 'ponytail' ||
    p.hairStyle === 'wavy' ||
    p.hairStyle === 'buns' ||
    p.hairStyle === 'curly'
  ) {
    hair = p.hairStyle;
  }

  let accessory: PixelHatStyle = 'none';
  if (p.hatStyle === 'cap' || p.hatStyle === 'beanie' || p.hatStyle === 'sprout') {
    accessory = p.hatStyle;
  } else if (p.accessory === 'headphones' || p.accessory === 'glasses') {
    accessory = p.accessory;
  }

  let shirt: PixelTopStyle = 'hoodie';
  if (p.topStyle === 'tshirt' || p.topStyle === 'jacket' || p.topStyle === 'shirt') {
    shirt = p.topStyle;
  }

  const avatarPreset = inferAvatarPreset(p);
  const outfitTone: PixelOutfitTone =
    p.pixelOutfitTone === 'blue' || p.pixelOutfitTone === 'green' || p.pixelOutfitTone === 'red'
      ? p.pixelOutfitTone
      : inferOutfitTone(p.outfitColor);

  return {
    avatarPreset,
    outfitTone,
    body: p.bodyStyle === 'chibi-b' ? 'petite' : 'normal',
    skinTone: p.skinTone || '#F4C29F',
    hairStyle: hair,
    hairColor: p.hairColor || '#5E3A24',
    shirtStyle: shirt,
    shirtColor: p.outfitColor || '#2563EB',
    pantsStyle: p.pantsStyle || 'jeans',
    pantsColor: p.pantsColor || '#4B5563',
    shoesStyle: p.shoesStyle || 'sneakers',
    shoesColor: p.shoesColor || '#2563EB',
    accessory,
    accessoryColor: p.accessoryColor || '#F59E0B',
    backpack: p.backpack || 'none',
    backpackColor: p.backpackColor || '#E11D48',
    petSpecies: p.petSpecies === 'cat' || p.petSpecies === 'bunny' ? p.petSpecies : 'dog',
    petName: p.petName || 'Mochi',
  };
}
