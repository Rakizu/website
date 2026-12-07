import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import type { MaskBrushStroke } from '@/lib/studio/ai/mask-brush';

export type StudioToolId = 'cutout' | 'autofix' | 'crop' | 'tone' | 'privacy';

export type BackgroundMode = 'original' | 'transparent' | 'solid' | 'gradient' | 'bokeh';

export type BgEngineQuality = 'cloud' | 'fast' | 'classic';

export type AspectPresetId = 'free' | '16:9' | '4:3' | '1:1' | '3:4' | '4:5';

export type FrameMode = 'crop' | 'pad';

export type OutputFormat = 'image/webp' | 'image/png';

export type QualityPreset = 'light' | 'balanced' | 'high';

export type ColorPresetId =
  | 'normal'
  | 'clean'
  | 'portrait'
  | 'outdoor'
  | 'schoolGold'
  | 'document'
  | 'mono';

export type CornerPosition = 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';

export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PrivacyBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: 'mosaic' | 'blur';
}

export type CustomPresetSourceFormat = 'cube' | 'xmp' | 'json' | 'manual';

export interface CustomColorRecipeData {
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

export interface CustomColorPreset {
  id: string;
  label: string;
  kind: 'recipe' | 'lut3d';
  sourceFormat: CustomPresetSourceFormat;
  recipe?: CustomColorRecipeData;
  lut17Base64?: string;
  createdAt: string;
}

export interface BackgroundSpec {
  mode: BackgroundMode;
  engineQuality: BgEngineQuality;
  colorHex: string;
  gradientColors: [string, string];
  bokehStrength: number;
  softShadow: boolean;
  edgeTighten: number;
  edgeCrispness: number;
  wandTolerance: number;
  wandContiguous: boolean;
  wandSeedPoint: { x: number; y: number } | null;
  decontaminateStrength: number;
  maskStrokes: MaskBrushStroke[];
}

export interface FramingSpec {
  aspectPreset: AspectPresetId;
  frameMode: FrameMode;
  cropRect: CropRect;
  padColor: string;
  padBlurBackdrop: boolean;
  zoom: number;
  rotation: 0 | 90 | 180 | 270;
  straightenDeg: number;
  flipH: boolean;
  flipV: boolean;
}

export interface ToneSpec {
  autoEnhance: boolean;
  preset: ColorPresetId;
  customPresetId: string | null;
  presetStrength: number;
  brightness: number;
  shadows: number;
  highlights: number;
  contrast: number;
  vibrance: number;
  saturation: number;
  warmth: number;
  sharpness: number;
}

export interface WatermarkSpec {
  enabled: boolean;
  position: CornerPosition;
  opacity: number;
}

export interface OutputSpec {
  format: OutputFormat;
  qualityPreset: QualityPreset;
}

export interface StudioEditState {
  background: BackgroundSpec;
  framing: FramingSpec;
  tone: ToneSpec;
  privacyRegions: PrivacyBox[];
  watermark: WatermarkSpec;
  output: OutputSpec;
}

export interface StudioAssets {
  sourceCanvas: HTMLCanvasElement;
  cutoutCanvas: HTMLCanvasElement | null;
  logoImage: HTMLImageElement | null;
  sourceBytes: number;
  sourceWidth: number;
  sourceHeight: number;
  sourceKey: string;
}

export type FileHealthLevel = 'optimal' | 'moderate' | 'heavy';

export interface OutputEstimate {
  bytes: number;
  width: number;
  height: number;
  mimeType: string;
  health: FileHealthLevel;
  savingsPercent: number;
  previewDataUrl: string;
}

export interface UploadedStudioResult {
  url: string;
  secureUrl: string;
  publicId: string;
  folder: string;
  domain: CmsMediaDomain;
  entitySlug: string;
  width: number | null;
  height: number | null;
  bytes: number;
}
