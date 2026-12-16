// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const RETRO_PARAMS = [
  { kind: 'range' as const, key: 'noise_grain', label: 'Noise Grain', min: 0, max: 100, step: 1, defaultValue: 30, unit: '%' },
  { kind: 'range' as const, key: 'texture_opacity', label: 'Texture Opacity', min: 0, max: 100, step: 1, defaultValue: 45, unit: '%' },
  { kind: 'range' as const, key: 'flicker_speed', label: 'Flicker Speed', min: 0, max: 100, step: 1, defaultValue: 20, unit: '%' },
  { kind: 'range' as const, key: 'color_filter', label: 'Color Filter', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
];

const GLITCH_PARAMS = [
  { kind: 'range' as const, key: 'rgb_offset', label: 'RGB Offset', min: 0, max: 100, step: 1, defaultValue: 35, unit: 'px' },
  { kind: 'range' as const, key: 'speed', label: 'Speed', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
  { kind: 'range' as const, key: 'frequency', label: 'Frequency', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'range', label: 'Range', min: 0, max: 100, step: 1, defaultValue: 30, unit: '%' },
];

export const VFX_RETRO_GLITCH: readonly EffectDescriptor[] = [
  { id: 'vfx:1998', name: '1998 Camcorder', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:vhs-tracking', behavior: { mode: 'overlay_film' }, description: 'Warm 90s home tape grain & timestamp feel', params: RETRO_PARAMS },
  { id: 'vfx:retro-dv', name: 'Retro DV', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'stylize:retro', behavior: { mode: 'overlay_film' }, description: 'MiniDV interlaced chroma edge', params: RETRO_PARAMS },
  { id: 'vfx:super-8', name: 'Super 8 Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:old-film', behavior: { mode: 'overlay_film' }, description: '8mm gate weave & organic sprocket jitter', params: RETRO_PARAMS },
  { id: 'vfx:16mm-film', name: '16mm Film Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'stylize:grain', behavior: { mode: 'overlay_film' }, description: 'Fine emulsion grain and subtle flicker', params: RETRO_PARAMS },
  { id: 'vfx:film-burn', name: 'Film Burn Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'screen_burn' }, description: 'Organic amber light burn streaks', params: RETRO_PARAMS },
  { id: 'vfx:dust-scratches', name: 'Dust & Scratches Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:old-film', behavior: { mode: 'overlay_film' }, description: 'Authentic archival dust specks', params: RETRO_PARAMS },
  { id: 'vfx:data-mosh', name: 'Data Mosh Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:pixelate', behavior: { mode: 'block_shift', temporalHistoryFrames: 4 }, description: 'Pulsating macroblock smear', params: GLITCH_PARAMS },
  { id: 'vfx:pixel-sort', name: 'Pixel Sort Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:motion-blur', behavior: { mode: 'luma_sort' }, description: 'Luma-threshold pixel streaks', params: GLITCH_PARAMS },
  { id: 'vfx:screen-tear', name: 'Screen Tear Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:glitch', behavior: { mode: 'horizontal_tear' }, description: 'Vsync horizontal slice displacement', params: GLITCH_PARAMS },
  { id: 'vfx:hologram-scan', name: 'Hologram Scan Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:crt-monitor', behavior: { mode: 'cyan_scan' }, description: 'Sci-fi cyan scanline modulation', params: GLITCH_PARAMS },
];
