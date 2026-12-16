// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const PARTICLE_PARAMS = [
  { kind: 'range' as const, key: 'density', label: 'Density', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'speed', label: 'Speed', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
  { kind: 'range' as const, key: 'particle_size', label: 'Particle Size', min: 0, max: 100, step: 1, defaultValue: 35, unit: '%' },
  { kind: 'range' as const, key: 'wind_angle', label: 'Wind Angle', min: -45, max: 45, step: 1, defaultValue: 10, unit: 'derajat' },
];

const STYLE_PARAMS = [
  { kind: 'range' as const, key: 'intensity', label: 'Intensity', min: 0, max: 100, step: 1, defaultValue: 65, unit: '%' },
];

export const VFX_STYLE_PARTICLES: readonly EffectDescriptor[] = [
  { id: 'vfx:comic', name: 'Comic Book', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:halftone', behavior: { mode: 'ink_posterize' }, description: 'Bold ink edges & comic halftone shading', params: STYLE_PARAMS },
  { id: 'vfx:manga', name: 'Manga Ink', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:emboss', behavior: { mode: 'monochrome_ink' }, description: 'High-contrast black/white manga line art', params: STYLE_PARAMS },
  { id: 'vfx:oil-painting', name: 'Oil Painting', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:posterize', behavior: { mode: 'brush_quantize' }, description: 'Warm painted brushstroke texture', params: STYLE_PARAMS },
  { id: 'vfx:frosted-glass', name: 'Frosted Glass', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:blur-frame', behavior: { mode: 'diffuse_blur' }, description: 'Matte privacy glass blur texture', params: STYLE_PARAMS },
  { id: 'vfx:6-screen', name: '6-Screen Split', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:split-screen-4', behavior: { mode: 'grid_split' }, description: '3x2 tiled multi-screen layout', params: STYLE_PARAMS },
  { id: 'vfx:9-screen', name: '9-Screen Split', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:split-screen-4', behavior: { mode: 'grid_split' }, description: '3x3 mosaic multi-screen layout', params: STYLE_PARAMS },
  { id: 'vfx:rec-frame', name: 'REC Viewfinder', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, aliasOf: 'fx:cctv', behavior: { mode: 'hud_overlay' }, description: 'Camera recording tally & safe corner marks', params: STYLE_PARAMS },
  { id: 'vfx:polaroid', name: 'Polaroid Frame', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, hidden: true, behavior: { mode: 'frame_border' }, description: 'Classic instant photo matte border', params: STYLE_PARAMS },
  { id: 'vfx:cinema-bars', name: 'Cinema Bars (2.39:1)', category: 'stylize', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, hidden: true, behavior: { mode: 'letterbox' }, description: 'Clean widescreen letterbox bars', params: STYLE_PARAMS },
  { id: 'vfx:facial-relight', name: 'Facial Relight Pro', category: 'stylize', tier: 'pro', trackType: 'video_effect', supportsKeyframe: true, hidden: true, behavior: { mode: 'relight' }, description: 'Warm/neon studio key-light fill', params: STYLE_PARAMS },
  { id: 'vfx:snow', name: 'Snow Particles', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Soft drifting winter snowflakes', params: PARTICLE_PARAMS },
  { id: 'vfx:rain', name: 'Rain Streaks', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Angled high-speed rain droplets', params: PARTICLE_PARAMS },
  { id: 'vfx:lightning', name: 'Lightning Flash', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_lightning' }, description: 'Jagged sky lightning arcs', params: PARTICLE_PARAMS },
  { id: 'vfx:fog', name: 'Atmospheric Fog', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_fog' }, description: 'Layered low-lying drifting mist', params: PARTICLE_PARAMS },
  { id: 'vfx:fire-sparks', name: 'Fire Sparks', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Glowing rising embers and sparks', params: PARTICLE_PARAMS },
  { id: 'vfx:cherry-petals', name: 'Cherry Petals', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Drifting sakura blossoms', params: PARTICLE_PARAMS },
  { id: 'vfx:fireflies', name: 'Fireflies Glow', category: 'particle', tier: 'free', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Warm floating night fireflies', params: PARTICLE_PARAMS },
];
