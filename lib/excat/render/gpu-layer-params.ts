// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import { getFilterColorRecipe } from '../effects/catalog-filters-looks';
import { buildLut17Atlas2D, decodeLut17Base64 } from '../effects/lut-bridge';
import type { PlannedLayer } from './frame-planner';

export interface GpuLayerMapping {
  readonly supported: boolean;
  readonly uniforms: Float32Array;
  readonly lutKey?: string;
  readonly lutAtlas?: Uint8Array;
}

const GPU_FX_MODE_MAP: Readonly<Record<string, number>> = {
  'stylize:chromatic': 1, 'fx:rgb-flash': 1,
  'fx:ripple': 2, 'fx:kaleidoscope': 3, 'fx:fisheye': 4, 'fx:pixelate': 5,
  'fx:glitch': 7, 'fx:vhs-tracking': 7,
  'stylize:retro': 8, 'fx:old-film': 8, 'fx:crt-monitor': 8,
  'fx:invert': 9,
  'fx:flash': 10, 'fx:strobe': 10, 'fx:flicker': 10, 'fx:beat-pulse': 10,
  'fx:split-screen-4': 11,
  'vfx:turbulent-displace': 12, 'vfx:liquid-warp': 12, 'vfx:glass-ripple': 12,
};

const GPU_COLOR_IDS = new Set(['color:adjust', 'color:vignette', 'color:mono', 'color:cinematic', 'lut:cube17']);

export function buildGpuLayerUniforms(layer: PlannedLayer, planWidth: number): GpuLayerMapping {
  const unsupportedColor = layer.colorEffects.some((e) => !GPU_COLOR_IDS.has(e.effectId) && !getFilterColorRecipe(e.effectId));
  const unsupportedStylize = layer.stylizeEffects.some((e) => e.effectId !== 'key:chroma' && !(e.effectId in GPU_FX_MODE_MAP));
  const noSpecialComposite = layer.crop.left === 0 && layer.crop.top === 0 && layer.crop.right === 1 && layer.crop.bottom === 1 && layer.wipeLeft === 0 && layer.dipAmount === 0;
  if (layer.kind !== 'media' || unsupportedColor || unsupportedStylize || !noSpecialComposite) {
    return { supported: false, uniforms: new Float32Array(24) };
  }

  let exposure = 0, contrast = 0, saturation = 0, temperature = 0, vignette = 0, lutStrength = 0;
  let fR = 1, fG = 1, fB = 1, fLift = 0, lutKey: string | undefined, lutAtlas: Uint8Array | undefined;

  for (const fx of layer.colorEffects) {
    if (fx.effectId === 'color:adjust') {
      exposure += Number(fx.params.exposure ?? 0);
      contrast += Number(fx.params.contrast ?? 0);
      saturation += Number(fx.params.saturation ?? 0);
      temperature += Number(fx.params.temperature ?? 0);
    } else if (fx.effectId === 'color:vignette') {
      vignette = Math.max(vignette, Number(fx.params.amount ?? 0.35));
    } else if (fx.effectId === 'color:mono') {
      saturation = -1;
      contrast += Number(fx.params.contrast ?? 0.1);
    } else if (fx.effectId === 'lut:cube17') {
      const b64 = typeof fx.params.lutBase64 === 'string' ? fx.params.lutBase64 : '';
      const decoded = b64 ? decodeLut17Base64(b64) : null;
      if (decoded) {
        lutKey = b64.slice(0, 32);
        lutAtlas = buildLut17Atlas2D(decoded).data;
        lutStrength = Number(fx.params.strength ?? 1);
      }
    } else {
      const recipe = getFilterColorRecipe(fx.effectId);
      if (recipe) {
        const s = Math.max(0, Math.min(1, Number(fx.params.strength ?? 0.85)));
        fR *= 1 + (recipe.r - 1) * s;
        fG *= 1 + (recipe.g - 1) * s;
        fB *= 1 + (recipe.b - 1) * s;
        contrast += recipe.con * s;
        saturation += recipe.sat * s;
        fLift += (recipe.lift * s) / 255;
      }
    }
  }

  const chrFx = layer.stylizeEffects.find((e) => e.effectId === 'stylize:chromatic');
  const chromaKey = layer.stylizeEffects.find((e) => e.effectId === 'key:chroma');
  const mainFx = layer.stylizeEffects.find((e) => e.effectId !== 'key:chroma' && e.effectId !== 'stylize:chromatic');
  const fxMode = mainFx ? (GPU_FX_MODE_MAP[mainFx.effectId] ?? 0) : chrFx ? 1 : 0;
  const fxIntensity = mainFx ? Number(mainFx.params.intensity ?? 0.7) : 0.7;
  const firstMask = layer.masks[0];
  const maskKind = !firstMask ? 0 : firstMask.effectId === 'mask:rect' ? 1 : firstMask.effectId === 'mask:circle' ? 2 : 3;

  const rad = (layer.transform.rotation * Math.PI) / 180;
  const uniforms = new Float32Array([
    exposure, contrast, saturation, temperature,
    vignette, lutStrength, layer.transform.opacity, chrFx ? Number(chrFx.params.shift ?? 2) / Math.max(320, planWidth) : 0,
    layer.transform.x, layer.transform.y, 1 / Math.max(0.05, layer.transform.scale), Math.cos(rad),
    Math.sin(rad), layer.transform.flipX ? -1 : 1, layer.transform.flipY ? -1 : 1, ticksToSeconds(layer.tInClip),
    fR, fG, fB, fLift,
    fxMode, fxIntensity, chromaKey ? Number(chromaKey.params.similarity ?? 0.32) : 0, maskKind,
  ]);
  return { supported: true, uniforms, lutKey, lutAtlas };
}
