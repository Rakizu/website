// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import { getFilterColorRecipe, type ColorPresetRecipe } from '../effects/catalog-filters-looks';
import { composeFilterAndCubeLut17 } from '../effects/catalog-filters-lut';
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
const LUT_ATLAS_CACHE = new Map<string, Uint8Array>();

export function buildGpuLayerUniforms(
  layer: PlannedLayer,
  planWidth: number,
  planHeight?: number,
  srcWidth?: number,
  srcHeight?: number
): GpuLayerMapping {
  const unsupportedColor = layer.colorEffects.some((e) => !GPU_COLOR_IDS.has(e.effectId) && !getFilterColorRecipe(e.effectId));
  const unsupportedStylize = layer.stylizeEffects.some((e) => e.effectId !== 'key:chroma' && !(e.effectId in GPU_FX_MODE_MAP));
  const gpuStylizeCount = layer.stylizeEffects.filter((e) => e.effectId in GPU_FX_MODE_MAP).length;
  const unsupportedMask = layer.masks.length > 1 || layer.masks.some((m) => {
    const p = m.params;
    return (p.cx !== undefined && Math.abs(Number(p.cx) - 0.5) > 0.01)
      || (p.cy !== undefined && Math.abs(Number(p.cy) - 0.5) > 0.01)
      || p.invert === true || Number(p.invert) > 0
      || (p.width !== undefined && Math.abs(Number(p.width) - 0.6) > 0.01)
      || (p.radius !== undefined && Math.abs(Number(p.radius) - 0.35) > 0.01)
      || (p.feather !== undefined && Math.abs(Number(p.feather) - 0.1) > 0.01)
      || (p.angle !== undefined && Math.abs(Number(p.angle)) > 0.1);
  });
  const noSpecialComposite = layer.crop.left === 0 && layer.crop.top === 0 && layer.crop.right === 1 && layer.crop.bottom === 1 && layer.wipeLeft === 0 && layer.dipAmount === 0 && !unsupportedMask;
  if (layer.kind !== 'media' || unsupportedColor || unsupportedStylize || gpuStylizeCount > 1 || !noSpecialComposite) {
    return { supported: false, uniforms: new Float32Array(24) };
  }

  let exposure = 0, contrast = 0, saturation = 0, temperature = 0, vignette = 0, lutStrength = 0;
  let lutKey: string | undefined, lutAtlas: Uint8Array | undefined;
  const filterSteps: { readonly recipe: ColorPresetRecipe; readonly strength: number }[] = [];
  let userLut: { readonly table: Uint8Array; readonly strength: number; readonly sig: string } | null = null;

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
      if (decoded) userLut = { table: decoded, strength: Number(fx.params.strength ?? 1), sig: b64.slice(0, 24) };
    } else {
      const recipe = getFilterColorRecipe(fx.effectId);
      if (recipe) filterSteps.push({ recipe, strength: Math.max(0, Math.min(1, Number(fx.params.strength ?? 0.85))) });
    }
  }

  const composed = composeFilterAndCubeLut17(filterSteps, userLut);
  if (composed) {
    lutKey = `${composed.key}:${userLut?.sig ?? ''}`;
    let cachedAtlas = LUT_ATLAS_CACHE.get(lutKey);
    if (!cachedAtlas) {
      cachedAtlas = buildLut17Atlas2D(composed.table).data;
      if (LUT_ATLAS_CACHE.size >= 32) LUT_ATLAS_CACHE.clear();
      LUT_ATLAS_CACHE.set(lutKey, cachedAtlas);
    }
    lutAtlas = cachedAtlas;
    lutStrength = 1;
  }

  const chrFx = layer.stylizeEffects.find((e) => e.effectId === 'stylize:chromatic');
  const chromaKey = layer.stylizeEffects.find((e) => e.effectId === 'key:chroma');
  const mainFx = layer.stylizeEffects.find((e) => e.effectId !== 'key:chroma' && e.effectId !== 'stylize:chromatic');
  const fxMode = mainFx ? (GPU_FX_MODE_MAP[mainFx.effectId] ?? 0) : chrFx ? 1 : 0;
  const fxIntensity = mainFx ? Number(mainFx.params.intensity ?? 0.7) : 0.7;
  const firstMask = layer.masks[0];
  const maskKind = !firstMask ? 0 : firstMask.effectId === 'mask:rect' ? 1 : firstMask.effectId === 'mask:circle' ? 2 : 3;

  let fitInvX = 1;
  let fitInvY = 1;
  if (planHeight && planHeight > 0 && srcWidth && srcWidth > 0 && srcHeight && srcHeight > 0) {
    const fit = Math.min(planWidth / srcWidth, planHeight / srcHeight);
    fitInvX = planWidth / Math.max(1, srcWidth * fit);
    fitInvY = planHeight / Math.max(1, srcHeight * fit);
  }

  const rad = (layer.transform.rotation * Math.PI) / 180;
  const uniforms = new Float32Array([
    exposure, contrast, saturation, temperature,
    vignette, lutStrength, layer.transform.opacity, chrFx ? Number(chrFx.params.shift ?? 2) / Math.max(320, planWidth) : 0,
    layer.transform.x, layer.transform.y, 1 / Math.max(0.05, layer.transform.scale), Math.cos(rad),
    Math.sin(rad), layer.transform.flipX ? -1 : 1, layer.transform.flipY ? -1 : 1, ticksToSeconds(layer.tInClip),
    fitInvX, fitInvY, 1, 0,
    fxMode, fxIntensity, chromaKey ? Number(chromaKey.params.similarity ?? 0.32) : 0, maskKind,
  ]);
  return { supported: true, uniforms, lutKey, lutAtlas };
}
