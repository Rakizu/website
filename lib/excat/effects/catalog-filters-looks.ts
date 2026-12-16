// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

export type FilterGroupName = 'Everyday' | 'Portrait' | 'Cinematic' | 'Film' | 'Scenery' | 'Vibe';

export interface ColorPresetRecipe {
  readonly id: string;
  readonly name: string;
  readonly group: FilterGroupName;
  readonly desc: string;
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly con: number;
  readonly sat: number;
  readonly lift: number;
}

const RECIPES: readonly ColorPresetRecipe[] = [
  { id: 'filter:fresh', name: 'Fresh Morning', group: 'Everyday', desc: 'Clean airy highlights and fresh greens', r: 0.99, g: 1.04, b: 1.03, con: 0.08, sat: 0.14, lift: 4 },
  { id: 'filter:clear-milk', name: 'Milk Soft', group: 'Everyday', desc: 'Creamy luminous low-contrast skin veil', r: 1.05, g: 1.03, b: 1.04, con: -0.1, sat: -0.06, lift: 14 },
  { id: 'filter:ivory', name: 'Ivory Cream', group: 'Everyday', desc: 'Bright neutral ivory vlog tone', r: 1.04, g: 1.02, b: 0.98, con: 0.05, sat: 0.04, lift: 8 },
  { id: 'filter:crisp-daylight', name: 'Crisp Daylight', group: 'Everyday', desc: 'Clean bright clarity for outdoor vlogs', r: 0.99, g: 1.02, b: 1.06, con: 0.12, sat: 0.08, lift: 2 },
  { id: 'filter:studio-clean', name: 'Studio Clean', group: 'Everyday', desc: 'Neutral crisp commercial contrast', r: 1.0, g: 1.0, b: 1.0, con: 0.1, sat: 0.08, lift: 2 },
  { id: 'filter:golden-hour', name: 'Golden Hour', group: 'Everyday', desc: 'Warm sunset amber rim glow', r: 1.14, g: 1.04, b: 0.84, con: 0.08, sat: 0.22, lift: 6 },
  { id: 'filter:soft-portrait', name: 'Soft Portrait', group: 'Portrait', desc: 'Gentle flattering skin smoothness', r: 1.05, g: 1.01, b: 0.98, con: -0.06, sat: -0.05, lift: 10 },
  { id: 'filter:dark-chocolate', name: 'Dark Chocolate', group: 'Portrait', desc: 'Moody cocoa shadow editorial grade', r: 1.06, g: 0.97, b: 0.88, con: 0.22, sat: -0.16, lift: 0 },
  { id: 'filter:sunset-peach', name: 'Sunset Peach', group: 'Portrait', desc: 'Coral rose and warm peach fade', r: 1.12, g: 1.0, b: 0.95, con: 0.04, sat: 0.14, lift: 10 },
  { id: 'filter:warm-skin', name: 'Warm Natural Skin', group: 'Portrait', desc: 'Healthy sunlit bronze skin rendition', r: 1.08, g: 1.01, b: 0.93, con: 0.07, sat: 0.09, lift: 4 },
  { id: 'filter:teal-orange', name: 'Teal & Orange', group: 'Cinematic', desc: 'Blockbuster warm skin, teal shadows', r: 1.09, g: 1.0, b: 0.92, con: 0.16, sat: 0.18, lift: 4 },
  { id: 'filter:moody-blue', name: 'Moody Blue', group: 'Cinematic', desc: 'Cool slate cinematic night grading', r: 0.9, g: 0.98, b: 1.12, con: 0.2, sat: -0.1, lift: 2 },
  { id: 'filter:bleach-bypass', name: 'Bleach Bypass', group: 'Cinematic', desc: 'Gritty silver retention cinema look', r: 1.01, g: 1.01, b: 1.0, con: 0.28, sat: -0.42, lift: 0 },
  { id: 'filter:tokyo-night', name: 'Tokyo Night', group: 'Cinematic', desc: 'Rainy street teal & neon shadow', r: 0.94, g: 1.02, b: 1.13, con: 0.22, sat: 0.2, lift: 0 },
  { id: 'filter:documentary', name: 'Documentary', group: 'Cinematic', desc: 'Balanced natural film curve', r: 1.02, g: 1.0, b: 0.97, con: 0.12, sat: -0.06, lift: 4 },
  { id: 'filter:cine-amber', name: 'Cinema Amber', group: 'Cinematic', desc: 'Deep tungsten drama highlight roll', r: 1.13, g: 1.01, b: 0.85, con: 0.19, sat: 0.1, lift: 2 },
  { id: 'filter:warm-film', name: 'Warm Film', group: 'Film', desc: 'Golden analog cinema warmth', r: 1.08, g: 1.02, b: 0.91, con: 0.08, sat: 0.1, lift: 8 },
  { id: 'filter:kodak-gold', name: 'Kodak Gold', group: 'Film', desc: 'Rich nostalgic sunlit amber tones', r: 1.11, g: 1.03, b: 0.88, con: 0.12, sat: 0.16, lift: 6 },
  { id: 'filter:fuji-velvia', name: 'Fuji Vivid', group: 'Film', desc: 'Vibrant landscape contrast & saturation', r: 1.03, g: 1.05, b: 1.04, con: 0.18, sat: 0.3, lift: 0 },
  { id: 'filter:matte-vintage', name: 'Matte Vintage', group: 'Film', desc: 'Lifted blacks and faded retro wash', r: 1.04, g: 1.01, b: 0.94, con: -0.08, sat: -0.15, lift: 18 },
  { id: 'filter:retro-90s', name: 'Retro 90s Cam', group: 'Film', desc: 'Analog camcorder cool-green tint', r: 0.98, g: 1.05, b: 0.95, con: -0.05, sat: -0.1, lift: 12 },
  { id: 'filter:sepia-heritage', name: 'Sepia Archive', group: 'Film', desc: 'Classic antique brown print', r: 1.16, g: 1.02, b: 0.78, con: 0.06, sat: -0.7, lift: 10 },
  { id: 'filter:cloudless-sky', name: 'Cloudless Sky', group: 'Scenery', desc: 'Crisp blue skies & bright foliage', r: 0.94, g: 1.03, b: 1.11, con: 0.14, sat: 0.22, lift: 2 },
  { id: 'filter:forest-emerald', name: 'Forest Emerald', group: 'Scenery', desc: 'Lush foliage greens and deep woods', r: 0.93, g: 1.1, b: 0.96, con: 0.14, sat: 0.12, lift: 2 },
  { id: 'filter:desert-sand', name: 'Desert Sand', group: 'Scenery', desc: 'Dry terracotta & sandstone palette', r: 1.1, g: 1.01, b: 0.86, con: 0.1, sat: -0.08, lift: 8 },
  { id: 'filter:arctic-cool', name: 'Arctic Ice', group: 'Scenery', desc: 'Crisp glacier cyan highlights', r: 0.91, g: 1.03, b: 1.12, con: 0.15, sat: -0.08, lift: 6 },
  { id: 'filter:autumn-glow', name: 'Autumn Glow', group: 'Scenery', desc: 'Warm rust & copper foliage', r: 1.12, g: 0.99, b: 0.86, con: 0.14, sat: 0.18, lift: 4 },
  { id: 'filter:hdr-vivid', name: 'HDR Landscape', group: 'Scenery', desc: 'Punchy travel food & scenery pop', r: 1.04, g: 1.04, b: 1.04, con: 0.24, sat: 0.34, lift: 0 },
  { id: 'filter:cyber-neon', name: 'Cyber Neon', group: 'Vibe', desc: 'High-contrast cyan-magenta glow', r: 1.08, g: 0.92, b: 1.15, con: 0.26, sat: 0.32, lift: 0 },
  { id: 'filter:pastel-dream', name: 'Pastel Dream', group: 'Vibe', desc: 'Airy low-contrast soft highlights', r: 1.05, g: 1.02, b: 1.06, con: -0.14, sat: -0.12, lift: 16 },
  { id: 'filter:noir-hc', name: 'Noir Contrast', group: 'Vibe', desc: 'Punchy monochrome silver film', r: 1, g: 1, b: 1, con: 0.32, sat: -1, lift: 0 },
  { id: 'filter:duotone-cyan', name: 'Duotone Cyan', group: 'Vibe', desc: 'Cool editorial highlight tint', r: 0.86, g: 1.08, b: 1.14, con: 0.18, sat: -0.25, lift: 4 },
  { id: 'filter:duotone-gold', name: 'Duotone Navy Gold', group: 'Vibe', desc: 'Deep shadow indigo & gold sheen', r: 1.1, g: 1.04, b: 0.9, con: 0.22, sat: -0.15, lift: 4 },
  { id: 'filter:light-leak-warm', name: 'Warm Light Leak', group: 'Vibe', desc: 'Soft amber edge film bloom', r: 1.15, g: 1.01, b: 0.89, con: 0.05, sat: 0.15, lift: 12 },
  { id: 'filter:light-leak-prism', name: 'Prism Flare', group: 'Vibe', desc: 'Vibrant spectrum contrast tint', r: 1.12, g: 0.98, b: 1.08, con: 0.12, sat: 0.24, lift: 8 },
  { id: 'filter:lens-flare', name: 'Sun Wash', group: 'Vibe', desc: 'Bright lifted center atmosphere', r: 1.08, g: 1.06, b: 0.96, con: -0.06, sat: 0.05, lift: 14 },
];

const RECIPE_MAP = new Map(RECIPES.map((r) => [r.id, r]));
export const FILTER_GROUP_MAP = new Map<string, FilterGroupName>(RECIPES.map((r) => [r.id, r.group]));
export function getFilterColorRecipe(effectId: string): ColorPresetRecipe | undefined {
  return RECIPE_MAP.get(effectId);
}

export const EXTENDED_FILTER_DESCRIPTORS: readonly EffectDescriptor[] = RECIPES.map((r) => ({
  id: r.id,
  name: r.name,
  category: 'color',
  description: `${r.group}: ${r.desc}`,
  params: [{ kind: 'range', key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.02, defaultValue: 0.85 }],
}));

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/** Smooth S-curve contrast + complementary split-tone shadow/highlight grading (one source of truth for CPU & baked 17^3 LUT). */
export function evalPresetFilterRgb(
  rIn: number,
  gIn: number,
  bIn: number,
  recipe: ColorPresetRecipe,
  strength: number
): readonly [number, number, number] {
  const s = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0.85));
  const rm = 1 + (recipe.r - 1) * s;
  const gm = 1 + (recipe.g - 1) * s;
  const bm = 1 + (recipe.b - 1) * s;
  const conAmt = recipe.con * s;
  const sat = 1 + recipe.sat * s;
  const lift = recipe.lift * s;

  const soft01 = (v: number) => v >= 0.85
    ? 0.85 + 0.15 * Math.tanh((v - 0.85) / 0.15)
    : v <= 0.15
      ? 0.15 - 0.15 * Math.tanh((0.15 - v) / 0.15)
      : v;
  let nr = soft01((rIn * rm + lift) / 255);
  let ng = soft01((gIn * gm + lift) / 255);
  let nb = soft01((bIn * bm + lift) / 255);

  const scurve = (x: number) => {
    const sc = x * x * (3 - 2 * x);
    return conAmt >= 0
      ? x + (sc - x) * Math.min(1.4, conAmt * 2.2)
      : x + (0.5 + (x - 0.5) * (1 + conAmt * 0.85) - x);
  };
  nr = scurve(nr) * 255;
  ng = scurve(ng) * 255;
  nb = scurve(nb) * 255;

  const chromaKeep = Math.max(0, Math.min(1, 1 + recipe.sat));
  const bias = (recipe.r - recipe.b) * chromaKeep * s;
  const lumNorm = Math.max(0, Math.min(1, (0.299 * nr + 0.587 * ng + 0.114 * nb) / 255));
  const wSh = 1 - lumNorm;
  const wHi = lumNorm;
  nr += (-10 * bias * wSh) + (10 * bias * wHi);
  ng += (2 * bias * wSh) + (3 * bias * wHi);
  nb += (12 * bias * wSh) - (10 * bias * wHi);

  const l = 0.299 * nr + 0.587 * ng + 0.114 * nb;
  return [
    clamp255(soft01((l + (nr - l) * sat) / 255) * 255),
    clamp255(soft01((l + (ng - l) * sat) / 255) * 255),
    clamp255(soft01((l + (nb - l) * sat) / 255) * 255),
  ];
}

export function applyPresetFilterToRgba(rgba: Uint8ClampedArray, fx: ResolvedEffect): boolean {
  const recipe = RECIPE_MAP.get(fx.effectId);
  if (!recipe) return false;
  const s = Math.max(0, Math.min(1, Number(fx.params.strength ?? 0.85)));
  for (let i = 0; i < rgba.length; i += 4) {
    const [r, g, b] = evalPresetFilterRgb(rgba[i], rgba[i + 1], rgba[i + 2], recipe, s);
    rgba[i] = r;
    rgba[i + 1] = g;
    rgba[i + 2] = b;
  }
  return true;
}
