// SPDX-License-Identifier: MIT

import { evalCameraWiggle1D } from '../core/noise-and-curves';
import {
  easeOutBouncePenner,
  evalClubPulseBeat,
  evalDampedPendulum,
  evalHeartbeatLubDub,
  evalPivotPendulumArc,
  evalSpringDamped,
  evalSquashWobble,
} from './animations/easing-physics';
import type { EffectDescriptor, ResolvedEffect } from './effect-registry';

const EXT_ANIMATIONS: readonly [string, string, string][] = [
  ['anim:slide-left', 'Glide Left In', 'Smooth horizontal glide from right'],
  ['anim:slide-right', 'Glide Right In', 'Smooth horizontal glide from left'],
  ['anim:slide-down', 'Slide Down', 'Top drop-in entrance'],
  ['anim:zoom-in', 'Zoom In', 'Elastic focal entrance zoom'],
  ['anim:zoom-out', 'Zoom Out Pull', 'Pull-out wide reveal'],
  ['anim:bounce-in', 'Bounce In', 'Gravitational 4-parabola Penner bounce entrance'],
  ['anim:bounce-pop', 'Reels Bounce Pop', 'Underdamped Hooke spring pop for hooks & stickers'],
  ['anim:typewriter', 'Typewriter', 'Letter-by-letter typing text reveal'],
  ['anim:3d-slant', '3D Slant Entry', 'Dynamic tilted perspective swing entrance'],
  ['anim:outline-reveal', 'Wipe Reveal', 'Clean horizontal razor wipe entrance'],
  ['anim:sparkle-sweep', 'Light Sweep In', 'Shimmering scale and brightness reveal'],
  ['anim:rgb-split-out', 'Glitch Exit', 'Outro chromatic jitter & stutter exit flick'],
  ['anim:dolly-zoom-in', 'Dolly Zoom In', 'Continuous smooth cinematic push-in'],
  ['anim:dolly-pull-out', 'Dolly Pull Out', 'Continuous smooth camera pull-back'],
  ['anim:swing', 'Swing', 'Exponentially damped pendulum entrance'],
  ['anim:spin-in', 'Spin In', 'Clean 360 entrance twist'],
  ['anim:glitch-in', 'Glitch In', 'Crisp quantized digital stutter entry'],
  ['anim:type-rise', 'Caption Rise', 'Clean upward cubic-ease float for subtitles'],
  ['anim:shake-loop', 'Camera Shake Loop', 'Uncorrelated 3-axis Perlin handheld shake'],
  ['anim:pulse-beat', 'Pulse Beat', 'Exponential club beat kick impulse'],
  ['anim:heartbeat', 'Heartbeat', 'Physiological double-systole lub-dub pulse'],
  ['anim:pendulum', 'Pendulum Loop', 'Coupled top-pivot harmonic pendulum arc'],
  ['anim:wobble', 'Playful Wobble', 'Volume-preserving squash and stretch wobble'],
  ['anim:blink', 'Soft Blink', 'Raised-cosine rhythmic opacity pulse loop'],
  ['anim:rock', 'Gentle Rock', 'Cubic pause-and-lean editorial sway'],
  ['anim:breathe', 'Slow Breathe', 'Asymmetric 40/60 inhale-exhale scale curve'],
  ['anim:flip-in', 'Flip Entrance', 'Underdamped rotational snap-in'],
  ['anim:tilt-loop', 'Horizon Drift', 'Low-frequency Perlin micro-angle horizon drift'],
];

export const EXTENDED_ANIMATION_DESCRIPTORS: readonly EffectDescriptor[] = EXT_ANIMATIONS.map(([id, name, description]) => ({
  id,
  name,
  category: 'animation',
  description,
  params: [
    { kind: 'range', key: 'durationSec', label: 'Duration (s)', min: 0.1, max: 8, step: 0.05, defaultValue: 0.6 },
    { kind: 'range', key: 'intensity', label: 'Intensity', min: 0, max: 1, step: 0.05, defaultValue: 0.8 },
  ],
}));

export function evalExtendedAnimation(
  fx: ResolvedEffect,
  tInClipSec: number,
  inU: number,
  outU: number,
  intensity: number
): {
  readonly opacityMul?: number;
  readonly dx?: number;
  readonly dy?: number;
  readonly scaleMul?: number;
  readonly rotationDelta?: number;
  readonly wipeLeft?: number;
} | null {
  if (!fx.effectId.startsWith('anim:')) return null;
  const smooth = inU * inU * (3 - 2 * inU);
  const cubicOut = 1 - Math.pow(1 - Math.max(0, Math.min(1, inU)), 3);
  const inv = 1 - smooth;

  switch (fx.effectId) {
    case 'anim:slide-left':
      return { dx: (1 - cubicOut) * 0.35 * intensity, opacityMul: smooth };
    case 'anim:slide-right':
      return { dx: -(1 - cubicOut) * 0.35 * intensity, opacityMul: smooth };
    case 'anim:slide-down':
      return { dy: -(1 - cubicOut) * 0.25 * intensity, opacityMul: smooth };
    case 'anim:type-rise':
      return { dy: (1 - cubicOut) * 0.18 * intensity, opacityMul: smooth };
    case 'anim:zoom-in':
      return { scaleMul: 0.55 + 0.45 * cubicOut, opacityMul: smooth };
    case 'anim:zoom-out':
      return { scaleMul: 1 + (1 - cubicOut) * 0.45 * intensity, opacityMul: smooth };
    case 'anim:bounce-in': {
      const b = easeOutBouncePenner(inU);
      return { dy: -(1 - b) * 0.28 * intensity, scaleMul: 0.72 + 0.28 * b, opacityMul: Math.min(1, inU * 3) };
    }
    case 'anim:bounce-pop': {
      const s = evalSpringDamped(inU, 0.36, 15);
      return { scaleMul: Math.max(0.05, 0.35 + 0.65 * s), opacityMul: Math.min(1, inU * 3) };
    }
    case 'anim:typewriter':
      return { opacityMul: 1 };
    case 'anim:3d-slant': {
      const s = evalSpringDamped(inU, 0.48, 12);
      return { rotationDelta: (1 - s) * -16 * intensity, dx: (1 - s) * 0.18 * intensity, scaleMul: Math.max(0.1, 0.8 + 0.2 * s), opacityMul: smooth };
    }
    case 'anim:outline-reveal':
      return { wipeLeft: inv };
    case 'anim:sparkle-sweep':
      return { scaleMul: 0.92 + 0.08 * smooth, opacityMul: Math.min(1, smooth * 1.2) };
    case 'anim:rgb-split-out': {
      const outInv = Math.max(0, 1 - outU);
      if (outInv <= 0.001) return {};
      const stepT = Math.floor(tInClipSec * 12) / 12;
      return { dx: outInv * Math.sin(stepT * 47.3) * 0.045 * intensity, opacityMul: Math.max(0, outU) };
    }
    case 'anim:dolly-zoom-in':
      return { scaleMul: 1 + smooth * 0.22 * intensity };
    case 'anim:dolly-pull-out':
      return { scaleMul: 1.24 - smooth * 0.24 * intensity };
    case 'anim:swing':
      return { rotationDelta: evalDampedPendulum(inU, 26 * intensity, 4.2, 1.5), opacityMul: Math.min(1, inU * 2.5) };
    case 'anim:flip-in': {
      const s = evalSpringDamped(inU, 0.42, 13);
      return { rotationDelta: (1 - s) * 48 * intensity, scaleMul: Math.max(0.1, 0.7 + 0.3 * s), opacityMul: smooth };
    }
    case 'anim:spin-in':
      return { rotationDelta: (1 - cubicOut) * 360 * intensity, scaleMul: 0.5 + 0.5 * cubicOut, opacityMul: smooth };
    case 'anim:glitch-in': {
      const rem = 1 - inU;
      if (rem <= 0.001) return {};
      const stepT = Math.floor(tInClipSec * 14) / 14;
      return { dx: rem * Math.sin(stepT * 53.7) * 0.04 * intensity, opacityMul: Math.min(1, inU * 2.5) };
    }
    case 'anim:shake-loop':
      return {
        dx: evalCameraWiggle1D(tInClipSec, 0.018 * intensity, 2.8, 31),
        dy: evalCameraWiggle1D(tInClipSec, 0.014 * intensity, 2.4, 73),
        rotationDelta: evalCameraWiggle1D(tInClipSec, 1.8 * intensity, 2.1, 139),
      };
    case 'anim:pulse-beat':
      return { scaleMul: evalClubPulseBeat(tInClipSec, 2.0, 0.09 * intensity) };
    case 'anim:heartbeat':
      return { scaleMul: evalHeartbeatLubDub(tInClipSec, 1.25, 0.11 * intensity) };
    case 'anim:pendulum':
      return evalPivotPendulumArc(tInClipSec, 6 * intensity, 2.6, 0.14);
    case 'anim:wobble':
      return evalSquashWobble(tInClipSec, 0.06 * intensity);
    case 'anim:rock': {
      const s = Math.sin(tInClipSec * 2.1);
      return { rotationDelta: Math.sign(s) * Math.pow(Math.abs(s), 1.6) * 5 * intensity };
    }
    case 'anim:tilt-loop':
      return { rotationDelta: evalCameraWiggle1D(tInClipSec, 3.2 * intensity, 0.35, 211) };
    case 'anim:blink':
      return { opacityMul: 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(tInClipSec * 5.5 * Math.max(0.2, intensity))) };
    case 'anim:breathe': {
      const ph = ((tInClipSec * 0.32) % 1 + 1) % 1;
      const wave = ph < 0.4 ? Math.sin((ph / 0.4) * Math.PI * 0.5) : Math.cos(((ph - 0.4) / 0.6) * Math.PI * 0.5);
      return { scaleMul: 1 + wave * 0.045 * intensity };
    }
    default:
      return null;
  }
}
