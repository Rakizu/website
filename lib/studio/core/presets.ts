import type { AspectPresetId, ColorPresetId, StudioEditState, StudioToolId } from './types';

export interface BgColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const BG_COLOR_SWATCHES: readonly BgColorSwatch[] = [
  { id: 'white', label: 'Putih Studio', hex: '#FFFFFF' },
  { id: 'neutral', label: 'Abu Lembut', hex: '#EEF2F6' },
  { id: 'pasfoto-red', label: 'Merah Pas Foto', hex: '#DB1514' },
  { id: 'pasfoto-blue', label: 'Biru Pas Foto', hex: '#0054A6' },
  { id: 'navy-school', label: 'Navy Sekolah', hex: '#0B1E4D' },
  { id: 'gold-soft', label: 'Krem Emas', hex: '#F5E9CE' },
];

export interface BgGradientSwatch {
  id: string;
  label: string;
  colors: [string, string];
}

export const BG_GRADIENT_SWATCHES: readonly BgGradientSwatch[] = [
  { id: 'ivory-mist', label: 'Studio Terang', colors: ['#F8F7F4', '#DCE3F0'] },
  { id: 'navy-royale', label: 'Navy Royale', colors: ['#0B1E4D', '#1B45B4'] },
  { id: 'warm-sand', label: 'Hangat Klasik', colors: ['#FDFCFA', '#EADBC0'] },
];

export interface ColorPresetRecipe {
  id: ColorPresetId;
  label: string;
  brightness: number;
  shadows: number;
  highlights: number;
  contrast: number;
  vibrance: number;
  saturation: number;
  warmth: number;
  sharpness: number;
  matteBlacks: number;
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  mono?: boolean;
}

export const COLOR_PRESETS: readonly ColorPresetRecipe[] = [
  {
    id: 'normal',
    label: 'Asli',
    brightness: 0, shadows: 0, highlights: 0, contrast: 0, vibrance: 0, saturation: 0, warmth: 0, sharpness: 0,
    matteBlacks: 0, shadowTint: [0, 0, 0], highlightTint: [0, 0, 0],
  },
  {
    id: 'clean',
    label: 'Studio Bersih',
    brightness: 5, shadows: 14, highlights: -10, contrast: 10, vibrance: 10, saturation: 0, warmth: 0, sharpness: 14,
    matteBlacks: 0, shadowTint: [-2, 0, 3], highlightTint: [2, 2, 0],
  },
  {
    id: 'portrait',
    label: 'Potret Alami',
    brightness: 3, shadows: 10, highlights: -14, contrast: 6, vibrance: 12, saturation: 0, warmth: 6, sharpness: 8,
    matteBlacks: 4, shadowTint: [0, 2, 4], highlightTint: [5, 2, -2],
  },
  {
    id: 'outdoor',
    label: 'Cerah Lapangan',
    brightness: 2, shadows: 22, highlights: -24, contrast: 14, vibrance: 22, saturation: 0, warmth: -2, sharpness: 16,
    matteBlacks: 0, shadowTint: [-3, 1, 4], highlightTint: [3, 2, -1],
  },
  {
    id: 'schoolGold',
    label: 'Hangat Editorial',
    brightness: 2, shadows: 8, highlights: -12, contrast: 12, vibrance: 14, saturation: 0, warmth: 12, sharpness: 12,
    matteBlacks: 6, shadowTint: [-4, -1, 6], highlightTint: [8, 4, -4],
  },
  {
    id: 'document',
    label: 'Dokumen Tajam',
    brightness: 8, shadows: 6, highlights: 4, contrast: 22, vibrance: 0, saturation: -14, warmth: 0, sharpness: 28,
    matteBlacks: 0, shadowTint: [0, 0, 0], highlightTint: [0, 0, 0],
  },
  {
    id: 'mono',
    label: 'Monokrom',
    brightness: 2, shadows: 8, highlights: -8, contrast: 20, vibrance: 0, saturation: -100, warmth: 0, sharpness: 14,
    matteBlacks: 5, shadowTint: [0, 0, 0], highlightTint: [0, 0, 0], mono: true,
  },
];

export interface AspectOption {
  id: AspectPresetId;
  label: string;
  ratio: number | null;
}

export const ASPECT_OPTIONS: readonly AspectOption[] = [
  { id: 'free', label: 'Bebas', ratio: null },
  { id: '16:9', label: 'Banner 16:9', ratio: 16 / 9 },
  { id: '4:3', label: 'Foto 4:3', ratio: 4 / 3 },
  { id: '3:4', label: 'Pas Foto 3:4', ratio: 3 / 4 },
  { id: '1:1', label: 'Kotak 1:1', ratio: 1 },
  { id: '4:5', label: 'Potret 4:5', ratio: 4 / 5 },
];

export function createInitialStudioState(
  defaultAspect: AspectPresetId = 'free'
): StudioEditState {
  return {
    background: {
      mode: 'original',
      engineQuality: 'cloud',
      colorHex: '#FFFFFF',
      gradientColors: ['#F8F7F4', '#DCE3F0'],
      bokehStrength: 16,
      softShadow: true,
      edgeTighten: 0,
      edgeCrispness: 0,
      wandTolerance: 24,
      wandContiguous: true,
      wandSeedPoint: null,
      decontaminateStrength: 85,
      maskStrokes: [],
    },
    framing: {
      aspectPreset: defaultAspect,
      frameMode: 'crop',
      cropRect: { x: 0, y: 0, w: 1, h: 1 },
      padColor: '#F8F7F4',
      padBlurBackdrop: true,
      zoom: 1,
      rotation: 0,
      straightenDeg: 0,
      flipH: false,
      flipV: false,
    },
    tone: {
      autoEnhance: false,
      preset: 'normal',
      customPresetId: null,
      presetStrength: 85,
      brightness: 0,
      shadows: 0,
      highlights: 0,
      contrast: 0,
      vibrance: 0,
      saturation: 0,
      warmth: 0,
      sharpness: 0,
    },
    privacyRegions: [],
    watermark: { enabled: false, position: 'bottom-right', opacity: 0.78 },
    output: { format: 'image/webp', qualityPreset: 'balanced' },
  };
}

export function getModifiedStudioTools(
  s: StudioEditState
): Partial<Record<StudioToolId, boolean>> {
  const t = s.tone;
  const f = s.framing;
  return {
    cutout: s.background.mode !== 'original' || s.background.maskStrokes.length > 0,
    autofix: t.autoEnhance || t.preset !== 'normal' || Boolean(t.customPresetId),
    crop: f.rotation !== 0 || f.straightenDeg !== 0 || f.zoom !== 1 || f.flipH || f.flipV || f.frameMode === 'pad',
    tone: t.brightness !== 0 || t.shadows !== 0 || t.highlights !== 0 || t.contrast !== 0 || t.vibrance !== 0 || t.warmth !== 0 || t.sharpness > 0,
    privacy: s.privacyRegions.length > 0 || s.watermark.enabled,
  };
}
