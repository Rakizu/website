// SPDX-License-Identifier: MIT

import type { EffectDescriptor } from '../effect-registry';

const PARTICLE_PARAMS = [
  { kind: 'range' as const, key: 'density', label: 'Density', min: 0, max: 100, step: 1, defaultValue: 40, unit: '%' },
  { kind: 'range' as const, key: 'speed', label: 'Speed', min: 0, max: 100, step: 1, defaultValue: 50, unit: '%' },
  { kind: 'range' as const, key: 'particle_size', label: 'Particle Size', min: 0, max: 100, step: 1, defaultValue: 35, unit: '%' },
  { kind: 'range' as const, key: 'wind_angle', label: 'Wind Angle', min: -45, max: 45, step: 1, defaultValue: 10, unit: 'derajat' },
];

export const VFX_STYLE_PARTICLES: readonly EffectDescriptor[] = [
  { id: 'vfx:snow', name: 'Snow Particles', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Soft drifting winter snowflakes', params: PARTICLE_PARAMS },
  { id: 'vfx:rain', name: 'Rain Streaks', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Angled high-speed rain droplets', params: PARTICLE_PARAMS },
  { id: 'vfx:lightning', name: 'Lightning Flash', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_lightning' }, description: 'Jagged sky lightning arcs', params: PARTICLE_PARAMS },
  { id: 'vfx:fog', name: 'Atmospheric Fog', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_fog' }, description: 'Layered low-lying drifting mist', params: PARTICLE_PARAMS },
  { id: 'vfx:fire-sparks', name: 'Fire Sparks', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Glowing rising embers and sparks', params: PARTICLE_PARAMS },
  { id: 'vfx:cherry-petals', name: 'Cherry Petals', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Drifting sakura blossoms', params: PARTICLE_PARAMS },
  { id: 'vfx:fireflies', name: 'Fireflies Glow', category: 'particle', trackType: 'video_effect', supportsKeyframe: true, behavior: { mode: 'prng_particle_2d' }, description: 'Warm floating night fireflies', params: PARTICLE_PARAMS },
];
