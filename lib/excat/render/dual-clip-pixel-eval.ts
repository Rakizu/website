// SPDX-License-Identifier: MIT

import { evalFbm3D, mirrorUv01 } from '../core/noise-and-curves';
import {
  evalCardWipe3DUv, evalLightWipeEdgeGlow, evalSdfMaskAlpha, evalTwister3DUv, evalVoronoiShatter, type SdfMaskKind,
} from '../effects/transitions/math-geometry-3d';
import {
  evalAdditiveDissolve, evalFilmDissolveLinear, evalMobiusZoomUv, evalNonAdditiveDissolve, evalOpticsCompUv, evalRippleUv,
} from '../effects/transitions/math-optics-dissolve';
import {
  evalBandSlideUv, evalGaussianFlashEnvelope, evalGlitchTearOffset, evalScaleWipeUv, evalSeamlessZoomScale, evalShutterRollV, smoothstep,
} from '../effects/transitions/transitions-physics';
import {
  evalCrtShutoffPixel, evalCube3DPixel, evalDirBlurCutPixel, evalMorphCutPixel, evalMosaicPixel, evalPageCurlPixel,
} from './dual-clip-pixel-3d';

const SDF_MAP: Readonly<Record<string, SdfMaskKind>> = {
  'transition:iris-round': 'iris-round', 'transition:iris-diamond': 'iris-diamond', 'transition:ae-cc-jaws': 'cc-jaws',
  'transition:camera-shutter': 'camera-shutter', 'transition:clock-wipe': 'clock', 'transition:heart-mask': 'heart',
  'transition:star-mask': 'star', 'transition:split-quad': 'split-quad', 'transition:barn-doors-v': 'barn-doors-v',
  'transition:doors-open': 'doors-open', 'transition:doors-close': 'doors-close',
  'transition:blinds-h': 'blinds-h', 'transition:blinds-v': 'blinds-v',
  'transition:ae-linear-wipe': 'linear-angle', 'transition:ae-cc-light-wipe': 'linear-angle',
  'transition:wipe-left': 'linear-angle', 'transition:curtain': 'linear-angle',
};

function sampleNearest(buf: Uint8ClampedArray, w: number, h: number, u: number, v: number): readonly [number, number, number] {
  const x = Math.min(w - 1, Math.max(0, Math.round(mirrorUv01(u) * (w - 1))));
  const y = Math.min(h - 1, Math.max(0, Math.round(mirrorUv01(v) * (h - 1))));
  const idx = (y * w + x) * 4;
  return [buf[idx], buf[idx + 1], buf[idx + 2]];
}

export function evalDualClipPixel(
  bufA: Uint8ClampedArray, bufB: Uint8ClampedArray, w: number, h: number,
  u: number, v: number, id: string, p: number, params: Readonly<Record<string, number | string | boolean>>
): readonly [number, number, number] {
  const e = smoothstep(0, 1, p);
  const aspect = w / Math.max(1, h);
  const iA = (Math.round(v * (h - 1)) * w + Math.round(u * (w - 1))) * 4;
  const rA = bufA[iA], gA = bufA[iA + 1], bA = bufA[iA + 2];
  const rB = bufB[iA], gB = bufB[iA + 1], bB = bufB[iA + 2];
  const mixRgb = (a: readonly [number, number, number], b: readonly [number, number, number], t: number): readonly [number, number, number] => [
    Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t),
  ];

  if (id === 'transition:film-dissolve') return evalFilmDissolveLinear(rA, gA, bA, rB, gB, bB, e);
  if (id === 'transition:additive-dissolve') return evalAdditiveDissolve(rA, gA, bA, rB, gB, bB, p);
  if (id === 'transition:non-additive-dissolve') return evalNonAdditiveDissolve(rA, gA, bA, rB, gB, bB, e, Number(params.feather ?? 0.14));
  if (id === 'transition:dip-black') {
    const base = p < 0.5 ? ([rA, gA, bA] as const) : ([rB, gB, bB] as const);
    const k = Math.max(0, 1 - evalGaussianFlashEnvelope(p, 1.0, 0.22));
    return [Math.round(base[0] * k), Math.round(base[1] * k), Math.round(base[2] * k)];
  }
  if (id === 'transition:dip-white') {
    const base = mixRgb([rA, gA, bA], [rB, gB, bB], smoothstep(0.35, 0.65, p));
    const f = evalGaussianFlashEnvelope(p, 0.92, 0.18);
    return [Math.min(255, Math.round(base[0] + 255 * f)), Math.min(255, Math.round(base[1] + 255 * f)), Math.min(255, Math.round(base[2] + 255 * f))];
  }
  if (id === 'transition:tv-shutoff') return evalCrtShutoffPixel(bufA, bufB, w, h, u, v, p, sampleNearest);
  if (id === 'transition:3d-cube') return evalCube3DPixel(bufA, bufB, w, h, u, v, e, sampleNearest);
  if (id === 'transition:page-curl') return evalPageCurlPixel(bufA, bufB, w, h, u, v, e, sampleNearest);
  if (id === 'transition:morph-cut') return evalMorphCutPixel(bufA, bufB, w, h, u, v, e, sampleNearest);
  if (id === 'transition:ae-dir-blur-cut') return evalDirBlurCutPixel(bufA, bufB, w, h, u, v, p, e, Number(params.angleDeg ?? 35), sampleNearest);
  if (id === 'transition:mix-blur') {
    const sp = 0.03 * Math.sin(Math.PI * p);
    const a1 = sampleNearest(bufA, w, h, u - sp, v), a2 = sampleNearest(bufA, w, h, u + sp, v);
    const b1 = sampleNearest(bufB, w, h, u - sp, v), b2 = sampleNearest(bufB, w, h, u + sp, v);
    return mixRgb([(a1[0] + a2[0]) * 0.5, (a1[1] + a2[1]) * 0.5, (a1[2] + a2[2]) * 0.5], [(b1[0] + b2[0]) * 0.5, (b1[1] + b2[1]) * 0.5, (b1[2] + b2[2]) * 0.5], e);
  }
  if (id === 'transition:film-roll') {
    const roll = evalShutterRollV(v, e, Number(params.rolls ?? 2));
    if (roll.blackout) return [0, 0, 0];
    return p < 0.5 ? sampleNearest(bufA, w, h, u, roll.v) : sampleNearest(bufB, w, h, u, roll.v);
  }
  if (id === 'transition:ae-optics-comp') {
    const wUv = evalOpticsCompUv(u, v, p, aspect, 1.35);
    return mixRgb(sampleNearest(bufA, w, h, wUv.u, wUv.v), sampleNearest(bufB, w, h, wUv.u, wUv.v), smoothstep(0.35, 0.65, p));
  }
  if (id === 'transition:vr-mobius-zoom') {
    const m = evalMobiusZoomUv(u, v, e, aspect, Number(params.twist ?? 1.4), Number(params.twist ?? 1.5));
    return mixRgb(sampleNearest(bufA, w, h, m.uA, m.vA), sampleNearest(bufB, w, h, m.uB, m.vB), smoothstep(0.35, 0.65, p));
  }
  if (id === 'transition:ripple-dissolve' || id === 'transition:liquid-warp') {
    const rUv = evalRippleUv(u, v, p, aspect, id === 'transition:liquid-warp' ? 0.2 : 0.14, id === 'transition:liquid-warp' ? 16 : 24);
    return mixRgb(sampleNearest(bufA, w, h, rUv.u, rUv.v), sampleNearest(bufB, w, h, rUv.u, rUv.v), e);
  }
  if (id === 'transition:chromatic-zoom' || id === 'transition:vr-chroma-leaks') {
    const shift = (id === 'transition:vr-chroma-leaks' ? 0.045 : 0.03) * Math.sin(Math.PI * p) * Math.hypot(u - 0.5, v - 0.5);
    const sA = evalSeamlessZoomScale(e, id === 'transition:vr-chroma-leaks' ? 1.15 : 1.4, 'out');
    const sB = evalSeamlessZoomScale(e, id === 'transition:vr-chroma-leaks' ? 1.15 : 1.4, 'in');
    const mixP = smoothstep(0.38, 0.62, p);
    return [
      mixRgb(sampleNearest(bufA, w, h, (u - 0.5) / sA + 0.5 + shift, v), sampleNearest(bufB, w, h, (u - 0.5) / sB + 0.5 + shift, v), mixP)[0],
      mixRgb(sampleNearest(bufA, w, h, (u - 0.5) / sA + 0.5, v), sampleNearest(bufB, w, h, (u - 0.5) / sB + 0.5, v), mixP)[1],
      mixRgb(sampleNearest(bufA, w, h, (u - 0.5) / sA + 0.5 - shift, v), sampleNearest(bufB, w, h, (u - 0.5) / sB + 0.5 - shift, v), mixP)[2],
    ];
  }
  if (id === 'transition:glitch-rgb-tear' || id === 'transition:glitch-cut') {
    const g = evalGlitchTearOffset(v, p, id === 'transition:glitch-rgb-tear' ? 0.1 : 0.08);
    const src = p < 0.5 ? bufA : bufB;
    return [sampleNearest(src, w, h, u + g.dx + g.rgbShift, v)[0], sampleNearest(src, w, h, u + g.dx, v)[1], sampleNearest(src, w, h, u + g.dx - g.rgbShift, v)[2]];
  }
  if (id === 'transition:ae-turbulent-dissolve' || id === 'transition:ink-blot') {
    const env = (id === 'transition:ae-turbulent-dissolve' ? 0.11 : 0.07) * Math.sin(Math.PI * p);
    const nx = evalFbm3D(u * 4, v * 4, p * 2, 3), ny = evalFbm3D(u * 4 + 3.1, v * 4 + 1.7, p * 2, 3);
    return mixRgb(sampleNearest(bufA, w, h, u + nx * env, v + ny * env), sampleNearest(bufB, w, h, u - nx * env, v - ny * env), e);
  }
  if (id === 'transition:ae-cc-scale-wipe') {
    const sw = evalScaleWipeUv(u, v, e, (Number(params.angleDeg ?? 0) * Math.PI) / 180, 6);
    return sw.showB ? [rB, gB, bB] : sampleNearest(bufA, w, h, sw.u, sw.v);
  }
  if (id === 'transition:band-slide') {
    const bs = evalBandSlideUv(u, v, e, Number(params.bands ?? 6));
    return sampleNearest(bs.showB ? bufB : bufA, w, h, bs.u, bs.v);
  }
  if (id === 'transition:mosaic') return evalMosaicPixel(bufA, bufB, w, h, u, v, p, e, sampleNearest);
  if (id === 'transition:ae-card-wipe' || id === 'transition:ae-cc-grid-wipe' || id === 'transition:3d-flip') {
    const isSingle = id === 'transition:3d-flip';
    const c = evalCardWipe3DUv(u, v, p, isSingle ? 1 : Number(params.cols ?? 5), isSingle ? 1 : Number(params.rows ?? 4), id === 'transition:ae-cc-grid-wipe' ? 0.7 : 0.45);
    if (c.face === 'bg') return [12, 12, 16];
    return sampleNearest(c.face === 'A' ? bufA : bufB, w, h, c.u, c.v);
  }
  if (id === 'transition:ae-cc-twister') {
    const tw = evalTwister3DUv(u, v, e);
    return tw.face === 'bg' ? [12, 12, 16] : sampleNearest(tw.face === 'A' ? bufA : bufB, w, h, tw.u, tw.v);
  }
  if (id === 'transition:ae-shatter-poly') {
    const sh = evalVoronoiShatter(u, v, e, Number(params.cols ?? 5), Number(params.rows ?? 4));
    return sh.showB ? [rB, gB, bB] : sampleNearest(bufA, w, h, sh.uA, sh.vA);
  }
  if (id === 'transition:luma-wipe') {
    const luma = (0.2126 * rA + 0.7152 * gA + 0.0722 * bA) / 255;
    const f = Math.max(0.02, Math.min(0.4, Number(params.feather ?? 0.12)));
    const alpha = Math.max(0, Math.min(1, (e + f - luma) / (2 * f)));
    return mixRgb([rA, gA, bA], [rB, gB, bB], alpha * alpha * (3 - 2 * alpha));
  }
  if (id.includes('whip-') || id.includes('slide-') || id.includes('push-')) {
    const isH = id.includes('left') || id.includes('right');
    const dir = id.includes('right') || id.includes('down') ? -1 : 1;
    const coord = (isH ? u : v) + dir * e;
    const showB = coord < 0 || coord > 1;
    const sc = showB ? coord - dir : coord;
    const src = showB ? bufB : bufA;
    if (!id.startsWith('transition:whip-')) return sampleNearest(src, w, h, isH ? sc : u, isH ? v : sc);
    const blur = 0.065 * Math.sin(Math.PI * p);
    let sr = 0, sg = 0, sb = 0;
    for (let k = -3; k <= 3; k += 1) {
      const c = sampleNearest(src, w, h, (isH ? sc : u) + (isH ? k * 0.35 * blur : k * 0.1 * blur), (isH ? v : sc) + (isH ? k * 0.1 * blur : k * 0.35 * blur));
      sr += c[0]; sg += c[1]; sb += c[2];
    }
    return [Math.round(sr / 7), Math.round(sg / 7), Math.round(sb / 7)];
  }
  if (id in SDF_MAP) {
    const ang = id === 'transition:wipe-left' ? Number(params.angleDeg ?? 0) : id === 'transition:curtain' ? 90 : Number(params.angleDeg ?? 35);
    const sdf = evalSdfMaskAlpha(SDF_MAP[id], u, v, e, aspect, Number(params.feather ?? 0.06), ang, Number(params.blades ?? params.teeth ?? 6));
    const mixed = mixRgb([rA, gA, bA], [rB, gB, bB], sdf.alpha);
    if (id !== 'transition:ae-cc-light-wipe') return mixed;
    const glow = evalLightWipeEdgeGlow(sdf.dist, e, p);
    return [Math.min(255, Math.round(mixed[0] + 255 * glow)), Math.min(255, Math.round(mixed[1] + 230 * glow)), Math.min(255, Math.round(mixed[2] + 190 * glow))];
  }
  if (id === 'transition:rotate-zoom' || id === 'transition:spin-cw' || id === 'transition:spin-ccw' || id === 'transition:zoom-in' || id === 'transition:zoom-out' || id === 'transition:ae-cc-radial-scale') {
    const zoomOut = id === 'transition:zoom-out';
    const kZoom = id === 'transition:ae-cc-radial-scale' ? 2.1 : id === 'transition:rotate-zoom' ? 2.6 : (id === 'transition:spin-cw' || id === 'transition:spin-ccw') ? 0.55 : 1.5;
    const sA = zoomOut ? Math.exp(-kZoom * e) : Math.exp(kZoom * e);
    const sB = zoomOut ? Math.exp(kZoom * (1 - e)) : evalSeamlessZoomScale(e, kZoom, 'in');
    const th = id === 'transition:rotate-zoom' ? e * Math.PI * 0.5 : id.includes('spin') ? e * Math.PI * (id.includes('ccw') ? -1 : 1) : 0;
    const ct = Math.cos(th), st = Math.sin(th);
    const dx = u - 0.5, dy = v - 0.5;
    const rx = dx * ct - dy * st, ry = dx * st + dy * ct;
    return mixRgb(sampleNearest(bufA, w, h, rx / sA + 0.5, ry / sA + 0.5), sampleNearest(bufB, w, h, rx / sB + 0.5, ry / sB + 0.5), smoothstep(0.35, 0.65, p));
  }
  return mixRgb([rA, gA, bA], [rB, gB, bB], e);
}
