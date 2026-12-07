// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

interface ColorPresetRecipe {
  readonly id: string;
  readonly name: string;
  readonly desc: string;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly con: number;
  readonly sat: number;
  readonly lift: number;
}

const RECIPES: readonly ColorPresetRecipe[] = [
  { id: 'filter:teal-orange', name: 'Teal & Orange', desc: 'Blockbuster warm skin, teal shadows', r: 1.09, g: 1.0, b: 0.92, con: 0.16, sat: 0.18, lift: 4 },
  { id: 'filter:warm-film', name: 'Warm Film', desc: 'Golden analog cinema warmth', r: 1.08, g: 1.02, b: 0.91, con: 0.08, sat: 0.1, lift: 8 },
  { id: 'filter:kodak-gold', name: 'Kodak Gold', desc: 'Rich nostalgic sunlit amber tones', r: 1.11, g: 1.03, b: 0.88, con: 0.12, sat: 0.16, lift: 6 },
  { id: 'filter:fuji-velvia', name: 'Fuji Vivid', desc: 'Vibrant landscape contrast & saturation', r: 1.03, g: 1.05, b: 1.04, con: 0.18, sat: 0.3, lift: 0 },
  { id: 'filter:matte-vintage', name: 'Matte Vintage', desc: 'Lifted blacks and faded retro wash', r: 1.04, g: 1.01, b: 0.94, con: -0.08, sat: -0.15, lift: 18 },
  { id: 'filter:crisp-daylight', name: 'Crisp Daylight', desc: 'Clean bright clarity for outdoor vlogs', r: 0.99, g: 1.02, b: 1.06, con: 0.12, sat: 0.08, lift: 2 },
  { id: 'filter:moody-blue', name: 'Moody Blue', desc: 'Cool slate cinematic night grading', r: 0.9, g: 0.98, b: 1.12, con: 0.2, sat: -0.1, lift: 2 },
  { id: 'filter:cyber-neon', name: 'Cyber Neon', desc: 'High-contrast cyan-magenta glow', r: 1.08, g: 0.92, b: 1.15, con: 0.26, sat: 0.32, lift: 0 },
  { id: 'filter:pastel-dream', name: 'Pastel Dream', desc: 'Airy low-contrast soft highlights', r: 1.05, g: 1.02, b: 1.06, con: -0.14, sat: -0.12, lift: 16 },
  { id: 'filter:golden-hour', name: 'Golden Hour', desc: 'Warm sunset amber rim glow', r: 1.14, g: 1.04, b: 0.84, con: 0.08, sat: 0.22, lift: 6 },
  { id: 'filter:noir-hc', name: 'Noir Contrast', desc: 'Punchy monochrome silver film', r: 1, g: 1, b: 1, con: 0.32, sat: -1, lift: 0 },
  { id: 'filter:sepia-heritage', name: 'Sepia Archive', desc: 'Classic antique brown print', r: 1.16, g: 1.02, b: 0.78, con: 0.06, sat: -0.7, lift: 10 },
  { id: 'filter:duotone-cyan', name: 'Duotone Cyan', desc: 'Cool editorial highlight tint', r: 0.86, g: 1.08, b: 1.14, con: 0.18, sat: -0.25, lift: 4 },
  { id: 'filter:duotone-gold', name: 'Duotone Navy Gold', desc: 'Deep shadow indigo & gold sheen', r: 1.1, g: 1.04, b: 0.9, con: 0.22, sat: -0.15, lift: 4 },
  { id: 'filter:light-leak-warm', name: 'Warm Light Leak', desc: 'Soft amber edge film bloom', r: 1.15, g: 1.01, b: 0.89, con: 0.05, sat: 0.15, lift: 12 },
  { id: 'filter:light-leak-prism', name: 'Prism Flare', desc: 'Vibrant spectrum contrast tint', r: 1.12, g: 0.98, b: 1.08, con: 0.12, sat: 0.24, lift: 8 },
  { id: 'filter:lens-flare', name: 'Sun Wash', desc: 'Bright lifted center atmosphere', r: 1.08, g: 1.06, b: 0.96, con: -0.06, sat: 0.05, lift: 14 },
  { id: 'filter:bleach-bypass', name: 'Bleach Bypass', desc: 'Gritty silver retention cinema look', r: 1.01, g: 1.01, b: 1.0, con: 0.28, sat: -0.42, lift: 0 },
  { id: 'filter:forest-emerald', name: 'Forest Emerald', desc: 'Lush foliage greens and deep woods', r: 0.93, g: 1.1, b: 0.96, con: 0.14, sat: 0.12, lift: 2 },
  { id: 'filter:desert-sand', name: 'Desert Sand', desc: 'Dry terracotta & sandstone palette', r: 1.1, g: 1.01, b: 0.86, con: 0.1, sat: -0.08, lift: 8 },
  { id: 'filter:tokyo-night', name: 'Tokyo Night', desc: 'Rainy street teal & neon shadow', r: 0.94, g: 1.02, b: 1.13, con: 0.22, sat: 0.2, lift: 0 },
  { id: 'filter:retro-90s', name: 'Retro 90s Cam', desc: 'Analog camcorder cool-green tint', r: 0.98, g: 1.05, b: 0.95, con: -0.05, sat: -0.1, lift: 12 },
  { id: 'filter:soft-portrait', name: 'Soft Portrait', desc: 'Gentle flattering skin smoothness', r: 1.05, g: 1.01, b: 0.98, con: -0.06, sat: -0.05, lift: 10 },
  { id: 'filter:studio-clean', name: 'Studio Clean', desc: 'Neutral crisp commercial contrast', r: 1.0, g: 1.0, b: 1.0, con: 0.1, sat: 0.08, lift: 2 },
  { id: 'filter:documentary', name: 'Documentary', desc: 'Balanced natural film curve', r: 1.02, g: 1.0, b: 0.97, con: 0.12, sat: -0.06, lift: 4 },
  { id: 'filter:autumn-glow', name: 'Autumn Glow', desc: 'Warm rust & copper foliage', r: 1.12, g: 0.99, b: 0.86, con: 0.14, sat: 0.18, lift: 4 },
  { id: 'filter:arctic-cool', name: 'Arctic Ice', desc: 'Crisp glacier cyan highlights', r: 0.91, g: 1.03, b: 1.12, con: 0.15, sat: -0.08, lift: 6 },
  { id: 'filter:sunset-peach', name: 'Sunset Peach', desc: 'Coral rose and warm peach fade', r: 1.12, g: 1.0, b: 0.95, con: 0.04, sat: 0.14, lift: 10 },
];

const RECIPE_MAP = new Map(RECIPES.map((r) => [r.id, r]));

export const EXTENDED_FILTER_DESCRIPTORS: readonly EffectDescriptor[] = RECIPES.map((r) => ({
  id: r.id,
  name: r.name,
  category: 'color',
  description: r.desc,
  params: [{ kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.02, defaultValue: 0.85 }],
}));

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function applyPresetFilterToRgba(rgba: Uint8ClampedArray, fx: ResolvedEffect): boolean {
  const recipe = RECIPE_MAP.get(fx.effectId);
  if (!recipe) return false;
  const s = Math.max(0, Math.min(1, Number(fx.params.strength ?? 0.85)));
  const rm = 1 + (recipe.r - 1) * s;
  const gm = 1 + (recipe.g - 1) * s;
  const bm = 1 + (recipe.b - 1) * s;
  const con = 1 + recipe.con * s;
  const sat = 1 + recipe.sat * s;
  const lift = recipe.lift * s;

  for (let i = 0; i < rgba.length; i += 4) {
    const r0 = (rgba[i] * rm + lift - 127.5) * con + 127.5;
    const g0 = (rgba[i + 1] * gm + lift - 127.5) * con + 127.5;
    const b0 = (rgba[i + 2] * bm + lift - 127.5) * con + 127.5;
    const l = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    rgba[i] = clamp255(l + (r0 - l) * sat);
    rgba[i + 1] = clamp255(l + (g0 - l) * sat);
    rgba[i + 2] = clamp255(l + (b0 - l) * sat);
  }
  return true;
}
