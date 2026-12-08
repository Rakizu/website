// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const OUTLINE_PARAMS = [
  { kind: 'range' as const, key: 'stroke_size', label: 'Stroke Size', min: 1, max: 50, step: 1, defaultValue: 8, unit: 'px' },
  { kind: 'range' as const, key: 'glow', label: 'Glow', min: 0, max: 100, step: 1, defaultValue: 60, unit: '%' },
];

const CLONE_PARAMS = [
  { kind: 'range' as const, key: 'trail_count', label: 'Trail Count', min: 2, max: 10, step: 1, defaultValue: 4, unit: 'frame' },
  { kind: 'range' as const, key: 'glow', label: 'Trail Opacity', min: 0, max: 100, step: 1, defaultValue: 65, unit: '%' },
];

const PRIVACY_PARAMS = [
  { kind: 'range' as const, key: 'blur_mosaic_size', label: 'Mosaic Size', min: 5, max: 100, step: 1, defaultValue: 35, unit: 'px' },
];

export const VFX_BODY_AI: readonly EffectDescriptor[] = [
  { id: 'body:electric-aura', name: 'Electric Aura', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_dilate', temporalHistoryFrames: 1 }, description: 'Cyan electric energy surrounding AI subject silhouette', params: OUTLINE_PARAMS },
  { id: 'body:fire-aura', name: 'Fire Aura', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_dilate', temporalHistoryFrames: 1 }, description: 'Fiery amber/red contour aura around subject', params: OUTLINE_PARAMS },
  { id: 'body:glowing-lines', name: 'Glowing Lines', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_edge', temporalHistoryFrames: 1 }, description: 'Crisp neon wireframe around subject', params: OUTLINE_PARAMS },
  { id: 'body:neon-outline', name: 'Neon Outline', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_edge', temporalHistoryFrames: 1 }, description: 'Bright glowing magenta/cyan body outline', params: OUTLINE_PARAMS },
  { id: 'body:rainbow-outline', name: 'Rainbow Outline', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_spectrum', temporalHistoryFrames: 1 }, description: 'Animated spectral gradient outline', params: OUTLINE_PARAMS },
  { id: 'body:white-stroke', name: 'White Sticker Stroke', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_dilate', temporalHistoryFrames: 1 }, description: 'Clean solid white cutout sticker edge', params: OUTLINE_PARAMS },
  { id: 'body:echo-clone', name: 'Echo Clone', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'temporal_ring_buffer', temporalHistoryFrames: 4 }, description: 'Staggered spatial subject clones', params: CLONE_PARAMS },
  { id: 'body:ghost-trail', name: 'Ghost Trail', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'temporal_ring_buffer', temporalHistoryFrames: 5 }, description: 'Fading motion silhouette trail behind subject', params: CLONE_PARAMS },
  { id: 'body:shadow-clone', name: 'Shadow Clone', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'temporal_ring_buffer', temporalHistoryFrames: 4 }, description: 'Dual offset silhouette shadows', params: CLONE_PARAMS },
  { id: 'body:dynamic-neon-trail', name: 'Dynamic Neon Trail Pro', category: 'body', tier: 'pro', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'temporal_ring_buffer', temporalHistoryFrames: 6 }, description: 'Color-cycled neon ghost afterimages', params: CLONE_PARAMS },
  { id: 'body:censored-mosaic', name: 'Censored Mosaic', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'head_bbox_mosaic', temporalHistoryFrames: 1 }, description: 'Automatic head pixelation censor box', params: PRIVACY_PARAMS },
  { id: 'body:pixel-face', name: 'Pixel Face', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'head_bbox_mosaic', temporalHistoryFrames: 1 }, description: 'Coarse privacy pixel mask over head bounds', params: PRIVACY_PARAMS },
  { id: 'body:auto-track-mosaic', name: 'Auto-Track Mosaic Pro', category: 'body', tier: 'pro', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'head_bbox_mosaic', temporalHistoryFrames: 2 }, description: 'EMA-smoothed moving privacy mosaic', params: PRIVACY_PARAMS },
  { id: 'body:dynamic-glitch-mask', name: 'Dynamic Glitch Mask Pro', category: 'body', tier: 'pro', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'head_bbox_glitch', temporalHistoryFrames: 1 }, description: 'Animated cyber glitch mask over face', params: PRIVACY_PARAMS },
  { id: 'body:hologram', name: 'Hologram Body', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_hologram', temporalHistoryFrames: 1 }, description: 'Translucent scanline body projection', params: OUTLINE_PARAMS },
  { id: 'body:xray', name: 'X-Ray Silhouette', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_xray', temporalHistoryFrames: 1 }, description: 'Inverted luminance bone-contrast scan', params: OUTLINE_PARAMS },
  { id: 'body:matrix-code', name: 'Matrix Code Body', category: 'body', tier: 'free', trackType: 'body_effect', supportsKeyframe: true, behavior: { mode: 'silhouette_matrix', temporalHistoryFrames: 1 }, description: 'Digital green rain masked to subject body', params: OUTLINE_PARAMS },
];
