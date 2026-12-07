import type {
  AspectPresetId,
  ColorPresetId,
  StudioEditState,
  ToneSpec,
} from './types';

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

export interface ColorPresetMeta {
  id: ColorPresetId;
  label: string;
  adjustments: Partial<Omit<ToneSpec, 'autoEnhance' | 'preset'>>;
}

export const COLOR_PRESETS: readonly ColorPresetMeta[] = [
  { id: 'normal', label: 'Asli', adjustments: {} },
  {
    id: 'clean',
    label: 'Cerah Bersih',
    adjustments: { brightness: 10, contrast: 12, saturation: 8, sharpness: 15 },
  },
  {
    id: 'portrait',
    label: 'Potret Alami',
    adjustments: { brightness: 6, contrast: 6, saturation: 4, warmth: 8 },
  },
  {
    id: 'schoolGold',
    label: 'Emas Hangat',
    adjustments: { brightness: 5, contrast: 10, saturation: 12, warmth: 20 },
  },
  {
    id: 'document',
    label: 'Dokumen Jelas',
    adjustments: { brightness: 12, contrast: 28, saturation: -18, sharpness: 35 },
  },
  {
    id: 'mono',
    label: 'Hitam Putih',
    adjustments: { contrast: 18, saturation: -100, sharpness: 12 },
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
      colorHex: '#FFFFFF',
      gradientColors: ['#F8F7F4', '#DCE3F0'],
      bokehStrength: 16,
      softShadow: true,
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
      brightness: 0,
      contrast: 0,
      saturation: 0,
      warmth: 0,
      sharpness: 0,
    },
    privacyRegions: [],
    watermark: {
      enabled: false,
      position: 'bottom-right',
      opacity: 0.78,
    },
    output: {
      format: 'image/webp',
      qualityPreset: 'balanced',
    },
  };
}
