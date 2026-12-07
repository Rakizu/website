import { COLOR_PRESETS, type ColorPresetRecipe } from '@/lib/studio/core/presets';
import type { CustomColorPreset, ToneSpec } from '@/lib/studio/core/types';
import { findCustomPresetById } from '@/lib/studio/grading/custom-preset-store';
import { applyLut3dToRgba, decodeLut17Base64 } from '@/lib/studio/grading/lut3d-parser';
import { analyzeAutoEnhance } from './auto-enhance-analyzer';
import {
  applySkinProtectedVibrance,
  applySplitToning,
  buildFilmicToneLut,
} from './filmic-lut';
import { applyLuminanceUnsharpMask } from './unsharp-mask';

export { analyzeAutoEnhance, type AutoEnhanceParams } from './auto-enhance-analyzer';

const lutDecodeCache = new Map<string, Uint8Array>();

function getDecodedLut(base64: string): Uint8Array | null {
  let cached = lutDecodeCache.get(base64);
  if (cached) return cached;
  const decoded = decodeLut17Base64(base64);
  if (!decoded) return null;
  if (lutDecodeCache.size > 24) {
    const oldest = lutDecodeCache.keys().next().value;
    if (oldest) lutDecodeCache.delete(oldest);
  }
  lutDecodeCache.set(base64, decoded);
  cached = decoded;
  return cached;
}

function clampChannel(val: number): number {
  return val < 0 ? 0 : val > 255 ? 255 : Math.round(val);
}

function resolveRecipe(tone: ToneSpec, custom: CustomColorPreset | null): ColorPresetRecipe {
  const mix = Math.max(0, Math.min(1, tone.presetStrength / 100));
  if (custom && custom.kind === 'recipe' && custom.recipe) {
    const r = custom.recipe;
    return {
      id: tone.preset,
      label: custom.label,
      brightness: tone.brightness + r.brightness * mix,
      shadows: tone.shadows + r.shadows * mix,
      highlights: tone.highlights + r.highlights * mix,
      contrast: tone.contrast + r.contrast * mix,
      vibrance: tone.vibrance + r.vibrance * mix,
      saturation: tone.saturation + r.saturation * mix,
      warmth: tone.warmth + r.warmth * mix,
      sharpness: tone.sharpness + r.sharpness * mix,
      matteBlacks: r.matteBlacks * mix,
      shadowTint: [r.shadowTint[0] * mix, r.shadowTint[1] * mix, r.shadowTint[2] * mix],
      highlightTint: [r.highlightTint[0] * mix, r.highlightTint[1] * mix, r.highlightTint[2] * mix],
      mono: r.mono && mix > 0.5,
    };
  }

  const base = custom ? COLOR_PRESETS[0] : COLOR_PRESETS.find((item) => item.id === tone.preset) || COLOR_PRESETS[0];
  return {
    id: base.id,
    label: base.label,
    brightness: tone.brightness + base.brightness * mix,
    shadows: tone.shadows + base.shadows * mix,
    highlights: tone.highlights + base.highlights * mix,
    contrast: tone.contrast + base.contrast * mix,
    vibrance: tone.vibrance + base.vibrance * mix,
    saturation: tone.saturation + base.saturation * mix,
    warmth: tone.warmth + base.warmth * mix,
    sharpness: tone.sharpness + base.sharpness * mix,
    matteBlacks: base.matteBlacks * mix,
    shadowTint: [base.shadowTint[0] * mix, base.shadowTint[1] * mix, base.shadowTint[2] * mix],
    highlightTint: [base.highlightTint[0] * mix, base.highlightTint[1] * mix, base.highlightTint[2] * mix],
    mono: base.mono && mix > 0.5,
  };
}

export function applyColorAndTone(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  tone: ToneSpec,
  explicitCustomPreset?: CustomColorPreset | null
): void {
  const custom = explicitCustomPreset !== undefined ? explicitCustomPreset : findCustomPresetById(tone.customPresetId);
  const lut17 = custom?.kind === 'lut3d' && custom.lut17Base64 ? getDecodedLut(custom.lut17Base64) : null;
  const rec = resolveRecipe(tone, custom);
  const autoActive = tone.autoEnhance;
  const hasToneWork =
    autoActive ||
    rec.brightness !== 0 || rec.shadows !== 0 || rec.highlights !== 0 || rec.contrast !== 0 ||
    rec.vibrance !== 0 || rec.saturation !== 0 || rec.warmth !== 0 || rec.sharpness > 0 ||
    rec.matteBlacks > 0 || rec.mono;

  if (!hasToneWork && (!lut17 || tone.presetStrength <= 0)) return;

  const img = ctx.getImageData(0, 0, width, height);
  const { data } = img;
  const auto = autoActive ? analyzeAutoEnhance(img) : null;

  if (lut17 && tone.presetStrength > 0) {
    applyLut3dToRgba(data, lut17, tone.presetStrength / 100);
  }

  if (hasToneWork) {
    const lut = buildFilmicToneLut({
      exposure: rec.brightness + (auto?.exposure || 0),
      contrast: rec.contrast + (auto?.contrast || 0),
      shadows: rec.shadows + (auto?.shadows || 0),
      highlights: rec.highlights + (auto?.highlights || 0),
      matteBlacks: rec.matteBlacks,
    });
    const totalVibrance = rec.vibrance + (auto?.vibrance || 0);
    const satFactor = Math.max(0, 1 + rec.saturation / 100);
    const warmShift = rec.warmth * 0.55;
    const hasTint = rec.shadowTint.some((v) => v !== 0) || rec.highlightTint.some((v) => v !== 0);

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      let r = data[i] * (auto?.gainR || 1) + warmShift;
      let g = data[i + 1] * (auto?.gainG || 1) + warmShift * 0.15;
      let b = data[i + 2] * (auto?.gainB || 1) - warmShift;
      const lumRaw = Math.max(0, Math.min(255, Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)));
      if (lumRaw > 1) {
        const scale = lut[lumRaw] / lumRaw;
        r *= scale; g *= scale; b *= scale;
      }
      if (rec.mono) {
        const bw = 0.3 * r + 0.59 * g + 0.11 * b;
        r = bw; g = bw; b = bw;
      } else {
        if (totalVibrance !== 0) [r, g, b] = applySkinProtectedVibrance(r, g, b, totalVibrance);
        if (satFactor !== 1) {
          const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = y + (r - y) * satFactor;
          g = y + (g - y) * satFactor;
          b = y + (b - y) * satFactor;
        }
        if (hasTint) {
          const lum01 = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          [r, g, b] = applySplitToning(r, g, b, lum01, rec.shadowTint, rec.highlightTint);
        }
      }
      data[i] = clampChannel(r);
      data[i + 1] = clampChannel(g);
      data[i + 2] = clampChannel(b);
    }

    const totalSharp = rec.sharpness + (auto ? 10 : 0);
    if (totalSharp > 0) applyLuminanceUnsharpMask(data, width, height, totalSharp);
  }

  ctx.putImageData(img, 0, 0);
}
