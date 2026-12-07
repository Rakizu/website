// SPDX-License-Identifier: MIT

import type { EffectDescriptor, ResolvedEffect } from './effect-registry';
import type { MotionModifier } from './transitions-animations';

const EXT_ANIMATIONS: readonly [string, string, string][] = [
  ['anim:slide-left', 'Slide Left', 'Smooth horizontal glide from right'],
  ['anim:slide-right', 'Slide Right', 'Smooth horizontal glide from left'],
  ['anim:slide-down', 'Slide Down', 'Top drop-in entrance'],
  ['anim:zoom-in', 'Zoom In', 'Elastic focal entrance zoom'],
  ['anim:zoom-out', 'Zoom Out', 'Pull-out wide reveal'],
  ['anim:bounce-in', 'Bounce In', 'Spring bounce entrance curve'],
  ['anim:swing', 'Swing', 'Pendulum swing entrance'],
  ['anim:spin-in', 'Spin In', 'Clean 360 entrance twist'],
  ['anim:glitch-in', 'Glitch In', 'Crisp stutter entry flick'],
  ['anim:type-rise', 'Caption Rise', 'Clean upward float for subtitles'],
  ['anim:shake-loop', 'Camera Shake Loop', 'Continuous subtle handheld shake'],
  ['anim:pulse-beat', 'Pulse Beat', 'Periodic rhythmic scale bump'],
  ['anim:heartbeat', 'Heartbeat', 'Double-pulse rhythmic zoom'],
  ['anim:pendulum', 'Pendulum Loop', 'Slow rhythmic tilt loop'],
  ['anim:wobble', 'Playful Wobble', 'Sticker wobble tilt loop'],
  ['anim:blink', 'Soft Blink', 'Rhythmic opacity pulse loop'],
  ['anim:rock', 'Gentle Rock', 'Editorial subtle lean motion'],
  ['anim:breathe', 'Slow Breathe', 'Calm subtle scale inhale-exhale'],
  ['anim:flip-in', 'Flip Entrance', 'Quick rotational snap-in'],
  ['anim:tilt-loop', 'Horizon Drift', 'Smooth micro-angle drift loop'],
];

export const EXTENDED_ANIMATION_DESCRIPTORS: readonly EffectDescriptor[] = EXT_ANIMATIONS.map(([id, name, description]) => ({
  id,
  name,
  category: 'animation',
  description,
  params: [
    { kind: 'range', key: 'durationSec', label: 'Duration (s)', min: 0.1, max: 5, step: 0.05, defaultValue: 0.6 },
    { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.05, defaultValue: 0.8 },
  ],
}));

export function evalExtendedAnimation(
  fx: ResolvedEffect,
  tInClipSec: number,
  inU: number,
  intensity: number
): Partial<MotionModifier> | null {
  if (!fx.effectId.startsWith('anim:')) return null;
  const smooth = inU * inU * (3 - 2 * inU);
  const inv = 1 - smooth;

  switch (fx.effectId) {
    case 'anim:slide-left':
      return { dx: inv * 0.35 * intensity, opacityMul: smooth };
    case 'anim:slide-right':
      return { dx: -inv * 0.35 * intensity, opacityMul: smooth };
    case 'anim:slide-down':
    case 'anim:type-rise':
      return { dy: (fx.effectId === 'anim:slide-down' ? -1 : 1) * inv * 0.25 * intensity, opacityMul: smooth };
    case 'anim:zoom-in':
      return { scaleMul: 0.55 + 0.45 * smooth, opacityMul: smooth };
    case 'anim:zoom-out':
      return { scaleMul: 1 + inv * 0.45 * intensity, opacityMul: smooth };
    case 'anim:bounce-in':
      return { scaleMul: 0.6 + 0.4 * smooth + Math.sin(inU * Math.PI * 2) * (1 - inU) * 0.12 * intensity, opacityMul: Math.min(1, inU * 2) };
    case 'anim:swing':
    case 'anim:flip-in':
      return { rotationDelta: inv * 45 * intensity, opacityMul: smooth };
    case 'anim:spin-in':
      return { rotationDelta: inv * 360 * intensity, scaleMul: 0.5 + 0.5 * smooth };
    case 'anim:glitch-in':
      return { dx: (1 - inU) * Math.sin(tInClipSec * 40) * 0.035 * intensity };
    case 'anim:shake-loop':
      return { dx: Math.sin(tInClipSec * 22) * 0.014 * intensity, dy: Math.cos(tInClipSec * 19) * 0.012 * intensity };
    case 'anim:pulse-beat':
    case 'anim:heartbeat':
      return { scaleMul: 1 + Math.abs(Math.sin(tInClipSec * 4.5)) * 0.08 * intensity };
    case 'anim:pendulum':
    case 'anim:rock':
    case 'anim:wobble':
    case 'anim:tilt-loop':
      return { rotationDelta: Math.sin(tInClipSec * 3.2) * 4 * intensity };
    case 'anim:blink':
      return { opacityMul: 0.5 + 0.5 * Math.cos(tInClipSec * 6 * intensity) };
    case 'anim:breathe':
      return { scaleMul: 1 + Math.sin(tInClipSec * 1.8) * 0.04 * intensity };
    default:
      return null;
  }
}
