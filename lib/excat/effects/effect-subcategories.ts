// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from './effect-registry';

export const VFX_SUBCATEGORIES = [
  'All', 'Trending', 'Lens', 'Retro', 'Glitch', 'Light', 'Motion', 'Style', 'Split & Mask', 'Nature', 'Body',
] as const;
export type VfxSubcategory = (typeof VFX_SUBCATEGORIES)[number];

export const TRANSITION_SUBCATEGORIES = [
  'All', 'Basic', 'Camera', 'Slide', 'Blur & Morph', 'Light', 'Glitch & 3D', 'Mask', 'Animation',
] as const;
export type TransitionSubcategory = (typeof TRANSITION_SUBCATEGORIES)[number];

const TRENDING_VFX_IDS = new Set([
  'fx:shake', 'fx:flash', 'fx:glitch', 'fx:old-film', 'fx:vhs-tracking',
  'vfx:halo-blur', 'vfx:diamond-zoom', 'vfx:camera-shake-pro', 'body:neon-outline', 'body:ghost-trail',
]);

export function classifyVfxSubcategory(desc: EffectDescriptor): Exclude<VfxSubcategory, 'All' | 'Trending'> {
  if (desc.category === 'body') return 'Body';
  if (desc.category === 'particle') return 'Nature';
  const id = desc.id;
  if (desc.category === 'mask' || desc.category === 'key' || id.includes('split-screen') || id.includes('mirror') || id === 'fx:cctv') {
    return 'Split & Mask';
  }
  if (id.includes('grain') || id.includes('retro') || id.includes('old-film') || id.includes('vhs') || id.includes('crt') || id.includes('tv-static') || id === 'fx:thermal' || id === 'vfx:film-burn') {
    return 'Retro';
  }
  if (id.includes('glitch') || id.includes('chromatic') || id === 'fx:rgb-flash' || id === 'fx:pixelate' || id === 'fx:invert') {
    return 'Glitch';
  }
  if (id.includes('flash') || id.includes('strobe') || id.includes('beat') || id === 'vfx:sunbeam' || id === 'vfx:aura-glow') {
    return 'Light';
  }
  if (id.includes('shake') || id.includes('zoom') || id.includes('swing') || id.includes('warp') || id.includes('displace') || id.includes('ripple') || id === 'fx:kaleidoscope') {
    return 'Motion';
  }
  if (id === 'fx:halftone' || id === 'fx:emboss' || id === 'fx:neon-outline' || id === 'fx:posterize') {
    return 'Style';
  }
  return 'Lens';
}

export function matchesVfxSubcategory(desc: EffectDescriptor, sub: VfxSubcategory): boolean {
  if (sub === 'All') return true;
  if (sub === 'Trending') return TRENDING_VFX_IDS.has(desc.id);
  return classifyVfxSubcategory(desc) === sub;
}

export function classifyTransitionSubcategory(desc: EffectDescriptor): Exclude<TransitionSubcategory, 'All'> {
  if (desc.category === 'animation') return 'Animation';
  const id = desc.id;
  if (id.includes('dissolve') || id === 'transition:dip-black' || id === 'transition:dip-white') {
    return id.includes('blur') || id.includes('ripple') ? 'Blur & Morph' : 'Basic';
  }
  if (id.includes('zoom') || id.includes('whip') || id.includes('spin') || id.includes('shutter') || id.includes('optics') || id.includes('roll')) {
    return 'Camera';
  }
  if (id.includes('blur') || id.includes('morph') || id.includes('ripple')) return 'Blur & Morph';
  if (id.includes('flash') || id.includes('burn') || id.includes('glare') || id.includes('light') || id.includes('streak')) return 'Light';
  if (id.includes('glitch') || id.includes('3d') || id.includes('shatter') || id.includes('twister') || id.includes('melt')) return 'Glitch & 3D';
  if (id.includes('wipe') || id.includes('iris') || id.includes('mask') || id.includes('jaws') || id.includes('ink') || id.includes('mosaic') || id.includes('blinds') || id.includes('doors') || id.includes('curtain')) {
    return 'Mask';
  }
  return 'Slide';
}

const SUBCAT_ID_LABELS: Readonly<Record<string, string>> = {
  All: 'Semua', Trending: 'Populer', Lens: 'Lensa', Retro: 'Retro', Glitch: 'Glitch',
  Light: 'Cahaya', Motion: 'Gerak', Style: 'Gaya', 'Split & Mask': 'Layar & Mask',
  Nature: 'Alam', Body: 'Tubuh AI', Basic: 'Dasar', Camera: 'Kamera', Slide: 'Geser',
  'Blur & Morph': 'Blur & Morph', 'Glitch & 3D': 'Glitch & 3D', Mask: 'Mask & Sapu', Animation: 'Animasi',
};

export function getSubcategoryLabel(sub: string, locale: 'id' | 'en'): string {
  return locale === 'en' ? sub : (SUBCAT_ID_LABELS[sub] ?? sub);
}
