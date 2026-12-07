import { COLOR_PRESETS } from '@/lib/studio/core/presets';
import type { ColorPresetId, StudioAssets, StudioEditState } from '@/lib/studio/core/types';
import { computeOutputDimensions } from './geometry-pass';
import { renderBackgroundAndSubject } from './background-pass';
import { applyColorAndTone } from './color-pass';
import { applyPrivacyRegions, applySchoolWatermark } from './overlay-pass';

export function composeStudioCanvas(
  targetCanvas: HTMLCanvasElement,
  assets: StudioAssets,
  state: StudioEditState,
  maxEdgePx: number
): { width: number; height: number } {
  const { width, height } = computeOutputDimensions(
    assets.sourceWidth,
    assets.sourceHeight,
    state.framing,
    maxEdgePx
  );

  if (targetCanvas.width !== width) targetCanvas.width = width;
  if (targetCanvas.height !== height) targetCanvas.height = height;

  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { width, height };

  ctx.clearRect(0, 0, width, height);
  renderBackgroundAndSubject(
    ctx,
    assets.sourceCanvas,
    assets.cutoutCanvas,
    width,
    height,
    state
  );
  applyColorAndTone(ctx, width, height, state.tone);
  applyPrivacyRegions(ctx, width, height, state.privacyRegions);
  applySchoolWatermark(ctx, width, height, assets.logoImage, state.watermark);

  return { width, height };
}

export function renderPresetThumbnails(
  sourceCanvas: HTMLCanvasElement
): Partial<Record<ColorPresetId, string>> {
  const out: Partial<Record<ColorPresetId, string>> = {};
  const thumbW = 96;
  const thumbH = 72;
  const c = document.createElement('canvas');
  c.width = thumbW;
  c.height = thumbH;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return out;

  const scale = Math.max(thumbW / sourceCanvas.width, thumbH / sourceCanvas.height);
  const dw = sourceCanvas.width * scale;
  const dh = sourceCanvas.height * scale;
  const dx = (thumbW - dw) / 2;
  const dy = (thumbH - dh) / 2;

  for (const preset of COLOR_PRESETS) {
    ctx.clearRect(0, 0, thumbW, thumbH);
    ctx.drawImage(sourceCanvas, dx, dy, dw, dh);
    applyColorAndTone(ctx, thumbW, thumbH, {
      autoEnhance: false,
      preset: preset.id,
      presetStrength: 85,
      brightness: 0,
      shadows: 0,
      highlights: 0,
      contrast: 0,
      vibrance: 0,
      saturation: 0,
      warmth: 0,
      sharpness: 0,
    });
    out[preset.id] = c.toDataURL('image/webp', 0.72);
  }
  return out;
}
