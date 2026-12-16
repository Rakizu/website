// SPDX-License-Identifier: MIT

import { ticksToSeconds } from '../core/ticks';
import { getFilterColorRecipe, type ColorPresetRecipe } from '../effects/catalog-filters-looks';
import { composeFilterAndCubeLut17 } from '../effects/catalog-filters-lut';
import { buildColorCurveLutFromParams } from '../effects/color-curves';
import { buildLut17Atlas2D, decodeLut17Base64 } from '../effects/lut-bridge';
import type { PlannedLayer } from './frame-planner';

export interface GpuExtraPass {
  readonly shader: 'optics' | 'stylize';
  readonly data: Float32Array;
}

export interface GpuLayerPassPlan {
  readonly supported: boolean;
  readonly uniforms: Float32Array;
  readonly extraPasses: readonly GpuExtraPass[];
  readonly lutKey?: string;
  readonly lutAtlas?: Uint8Array;
  readonly curveLut256?: Uint8Array;
}

const BASE_UV_MODE: Readonly<Record<string, number>> = {
  'stylize:chromatic': 1, 'fx:rgb-flash': 1, 'fx:ripple': 2, 'fx:kaleidoscope': 3, 'fx:fisheye': 4,
  'fx:pixelate': 5, 'fx:glitch': 7, 'fx:vhs-tracking': 7, 'stylize:retro': 8, 'fx:old-film': 8,
  'fx:crt-monitor': 8, 'fx:invert': 9, 'fx:flash': 10, 'fx:strobe': 10, 'fx:flicker': 10,
  'fx:beat-pulse': 10, 'fx:split-screen-4': 11, 'vfx:turbulent-displace': 12, 'vfx:liquid-warp': 12, 'vfx:glass-ripple': 12,
};

const OPTICS_PASS_MAP: Readonly<Record<string, number>> = {
  'stylize:blur': 1, 'fx:blur-frame': 1, 'vfx:halo-blur': 1, 'vfx:oblique-blur': 1,
  'fx:motion-blur': 2, 'vfx:diamond-zoom': 2, 'vfx:rack-focus': 2,
  'fx:radial-blur': 3, 'fx:tilt-shift': 3, 'fx:impact-zoom': 3,
  'stylize:sharpen': 4, 'fx:hdr-clarity': 4,
  'fx:halation': 5, 'vfx:film-burn': 5,
  'fx:corona-glow': 6, 'fx:lens-flare': 6, 'vfx:aura-glow': 6, 'vfx:sunbeam': 6, 'vfx:anamorphic-flare': 6, 'vfx:edge-glow': 6,
};

const STYLIZE_PASS_MAP: Readonly<Record<string, number>> = {
  'fx:halftone': 2, 'fx:emboss': 3, 'fx:neon-outline': 3, 'fx:posterize': 4, 'fx:thermal': 4,
  'stylize:grain': 5, 'fx:tv-static': 5, 'key:chroma': 8,
};

const LUT_CACHE = new Map<string, Uint8Array>();
const BASE_RING = Array.from({ length: 16 }, () => new Float32Array(24));
const PASS_RING = Array.from({ length: 32 }, () => new Float32Array(16));
const EMPTY_UNIFORMS = new Float32Array(24);
let baseCursor = 0;
let passCursor = 0;

function pushPass(
  list: GpuExtraPass[], shader: 'optics' | 'stylize',
  a0: number, a1: number, a2: number, a3: number, a4: number, a5: number, a6: number, a7: number,
  a8: number, a9: number, a10: number, a11: number, a12: number
): void {
  const b = PASS_RING[passCursor]; passCursor = (passCursor + 1) & 31;
  b[0] = a0; b[1] = a1; b[2] = a2; b[3] = a3; b[4] = a4; b[5] = a5; b[6] = a6; b[7] = a7;
  b[8] = a8; b[9] = a9; b[10] = a10; b[11] = a11; b[12] = a12; b[13] = 0; b[14] = 0; b[15] = 0;
  list.push({ shader, data: b });
}

function hexToNormRgb(hex: string): [number, number, number] {
  const c = hex.replace('#', '');
  if (c.length !== 6) return [0, 1, 0];
  const r = Number.parseInt(c.slice(0, 2), 16), g = Number.parseInt(c.slice(2, 4), 16), b = Number.parseInt(c.slice(4, 6), 16);
  return Number.isFinite(r + g + b) ? [r / 255, g / 255, b / 255] : [0, 1, 0];
}

export function planLayerGpuPasses(
  layer: PlannedLayer, planW: number, planH: number, srcW: number, srcH: number, shaderLod: 0 | 1 | 2 = 1
): GpuLayerPassPlan {
  if (layer.kind !== 'media') return { supported: false, uniforms: EMPTY_UNIFORMS, extraPasses: [] };
  const tSec = ticksToSeconds(layer.tInClip);
  const aspect = planW / Math.max(1, planH);
  const tx = 1 / Math.max(16, planW), ty = 1 / Math.max(16, planH);

  let exposure = 0, contrast = 0, saturation = 0, temperature = 0, vignette = 0, lutStrength = 0;
  let lutKey: string | undefined, lutAtlas: Uint8Array | undefined, curveLut256: Uint8Array | undefined;
  const filterSteps: { readonly recipe: ColorPresetRecipe; readonly strength: number }[] = [];
  let userLut: { readonly table: Uint8Array; readonly strength: number; readonly sig: string } | null = null;
  const extraPasses: GpuExtraPass[] = [];

  for (const fx of layer.colorEffects) {
    if (fx.effectId === 'color:adjust') {
      exposure += Number(fx.params.exposure ?? 0); contrast += Number(fx.params.contrast ?? 0);
      saturation += Number(fx.params.saturation ?? 0); temperature += Number(fx.params.temperature ?? 0);
    } else if (fx.effectId === 'color:vignette') {
      vignette = Math.max(vignette, Number(fx.params.amount ?? 0.35));
    } else if (fx.effectId === 'color:mono') {
      saturation = -1; contrast += Number(fx.params.contrast ?? 0.1);
    } else if (fx.effectId === 'color:curves') {
      curveLut256 = buildColorCurveLutFromParams(fx.params);
      pushPass(extraPasses, 'stylize', 1, Number(fx.params.amount ?? 1), 0, 0, 0, 0, 0, 0, 0, tx, ty, tSec, aspect);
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
    let hit = LUT_CACHE.get(lutKey);
    if (!hit) { hit = buildLut17Atlas2D(composed.table).data; if (LUT_CACHE.size >= 32) LUT_CACHE.clear(); LUT_CACHE.set(lutKey, hit); }
    lutAtlas = hit; lutStrength = 1;
  }

  const uvFxList = layer.stylizeEffects.filter((e) => e.effectId in BASE_UV_MODE && e.effectId !== 'stylize:chromatic');
  const firstUv = uvFxList[0];
  for (const fx of layer.stylizeEffects) {
    if (fx === firstUv || fx.effectId === 'stylize:chromatic') continue;
    if (fx.effectId in OPTICS_PASS_MAP) {
      const m = OPTICS_PASS_MAP[fx.effectId];
      const val = Number(fx.params.radius ?? fx.params.amount ?? fx.params.intensity ?? fx.params.glow_intensity ?? 0.5);
      const norm = val > 2 ? val / 100 : val;
      if (m === 1) {
        const rPx = fx.effectId === 'stylize:blur' ? Number(fx.params.radius ?? 6) : Math.max(2, norm * 14);
        pushPass(extraPasses, 'optics', 1, rPx, 0, 0, 0, tx, ty, shaderLod, tSec, aspect, 0, 0, 0);
        pushPass(extraPasses, 'optics', 1, rPx, 1, 0, 0, tx, ty, shaderLod, tSec, aspect, 0, 0, 0);
      } else {
        const ang = ((Number(fx.params.angle ?? 25) * Math.PI) / 180);
        const p0 = m === 2 ? Math.min(0.06, norm * 0.05) : m === 3 ? Math.min(0.12, norm * 0.09) : m === 4 ? norm * 1.4 : 0.65;
        const p1 = m === 2 ? ang : m >= 5 ? Math.max(0.2, norm * 1.2) : 0;
        const p2 = fx.effectId === 'fx:tilt-shift' ? 1 : 0;
        pushPass(extraPasses, 'optics', m, p0, p1, p2, 0, tx, ty, shaderLod, tSec, aspect, 0, 0, 0);
      }
    } else if (fx.effectId in STYLIZE_PASS_MAP) {
      const m = STYLIZE_PASS_MAP[fx.effectId];
      if (m === 8) {
        const [kr, kg, kb] = hexToNormRgb(String(fx.params.keyColor ?? '#00FF00'));
        pushPass(extraPasses, 'stylize', 8, Number(fx.params.similarity ?? 0.32), Number(fx.params.smoothness ?? 0.12), Number(fx.params.spill ?? 0.5), 0, kr, kg, kb, 0, tx, ty, tSec, aspect);
      } else {
        const val = Number(fx.params.amount ?? fx.params.intensity ?? 0.5);
        const p0 = val > 2 ? val / 100 : val;
        const p1 = fx.effectId === 'fx:neon-outline' || fx.effectId === 'fx:thermal' ? 1 : 0;
        pushPass(extraPasses, 'stylize', m, p0, p1, 0, 0, 0, 0, 0, 0, tx, ty, tSec, aspect);
      }
    } else if (fx.effectId in BASE_UV_MODE) {
      pushPass(extraPasses, 'stylize', 5, 0.12, 0, 0, 0, 0, 0, 0, 0, tx, ty, tSec, aspect);
    }
  }

  for (const m of layer.masks) {
    const mk = m.effectId === 'mask:rect' ? 1 : m.effectId === 'mask:circle' ? 2 : 3;
    const p = m.params;
    const angRad = (Number(p.angle ?? 0) * Math.PI) / 180;
    pushPass(extraPasses, 'stylize', 6, mk, Number(p.cx ?? 0.5), Number(p.cy ?? 0.5), Number(p.width ?? p.radius ?? 0.6), Number(p.height ?? 0.6), Number(p.feather ?? 0.1), angRad, p.invert ? 1 : 0, tx, ty, tSec, aspect);
  }

  const hasCrop = layer.crop.left > 0.001 || layer.crop.top > 0.001 || layer.crop.right < 0.999 || layer.crop.bottom < 0.999 || layer.wipeLeft > 0.001 || layer.dipAmount > 0.001;
  if (hasCrop) {
    const isWhiteDip = layer.dipColor?.toUpperCase() === '#FFFFFF' ? 1 : 0;
    pushPass(extraPasses, 'stylize', 7, layer.crop.left, layer.crop.top, layer.crop.right, layer.crop.bottom, layer.wipeLeft, layer.dipAmount, isWhiteDip, 0, tx, ty, tSec, aspect);
  }

  const fit = Math.min(planW / Math.max(1, srcW), planH / Math.max(1, srcH));
  const fitInvX = planW / Math.max(1, srcW * fit);
  const fitInvY = planH / Math.max(1, srcH * fit);
  const chrFx = layer.stylizeEffects.find((e) => e.effectId === 'stylize:chromatic');
  const rad = (layer.transform.rotation * Math.PI) / 180;
  const uniforms = BASE_RING[baseCursor]; baseCursor = (baseCursor + 1) & 15;
  uniforms[0] = exposure; uniforms[1] = contrast; uniforms[2] = saturation; uniforms[3] = temperature;
  uniforms[4] = vignette; uniforms[5] = lutStrength; uniforms[6] = layer.transform.opacity;
  uniforms[7] = chrFx ? Number(chrFx.params.shift ?? 2) / Math.max(320, planW) : 0;
  uniforms[8] = layer.transform.x; uniforms[9] = layer.transform.y;
  uniforms[10] = 1 / Math.max(0.05, layer.transform.scale); uniforms[11] = Math.cos(rad);
  uniforms[12] = Math.sin(rad); uniforms[13] = layer.transform.flipX ? -1 : 1; uniforms[14] = layer.transform.flipY ? -1 : 1;
  uniforms[15] = tSec; uniforms[16] = fitInvX; uniforms[17] = fitInvY; uniforms[18] = 1; uniforms[19] = 0;
  uniforms[20] = firstUv ? (BASE_UV_MODE[firstUv.effectId] ?? 0) : chrFx ? 1 : 0;
  uniforms[21] = firstUv ? Number(firstUv.params.intensity ?? 0.7) : 0.7; uniforms[22] = 0; uniforms[23] = 0;
  return { supported: true, uniforms, extraPasses, lutKey, lutAtlas, curveLut256 };
}
