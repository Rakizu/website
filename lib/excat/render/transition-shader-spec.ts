// SPDX-License-Identifier: MIT

export interface TransitionShaderSpec {
  readonly family: 'optics' | 'geom3d';
  readonly mode: number;
  readonly p0: number;
  readonly p1: number;
  readonly p2: number;
  readonly p3: number;
}

export interface NormalizedTransitionParams {
  readonly feather: number;
  readonly angleDeg: number;
  readonly invert: boolean;
  readonly bands: number;
  readonly cols: number;
  readonly rows: number;
  readonly rolls: number;
  readonly twist: number;
  readonly glitchAmp: number;
  readonly rgbShift: number;
  readonly durationSec: number;
}

function clamp(v: number, min: number, max: number): number {
  return Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : min;
}

/** Normalizes mixed transition catalog units (px vs UV, angle vs angleDeg) identically for WGSL, CPU & Thumbnail Baker. */
export function normalizeTransitionParams(
  raw: Readonly<Record<string, number | string | boolean>>,
  fallbackAngle = 35
): NormalizedTransitionParams {
  const rawFeather = raw.feather ?? raw.edge_feather;
  let feather = 0.08;
  if (typeof rawFeather === 'number' && Number.isFinite(rawFeather)) {
    feather = rawFeather > 1 ? clamp(rawFeather / 250, 0.008, 0.35) : rawFeather <= 0 ? 0.008 : clamp(rawFeather, 0.005, 0.4);
  }
  const rawAngle = raw.angleDeg ?? raw.angle ?? fallbackAngle;
  const angleDeg = typeof rawAngle === 'number' && Number.isFinite(rawAngle) ? rawAngle : fallbackAngle;
  const invert = Boolean(raw.matte_invert ?? false);
  const bands = Math.round(clamp(Number(raw.bands ?? raw.blades ?? raw.teeth ?? 6), 2, 20));
  const cols = Math.round(clamp(Number(raw.cols ?? 5), 1, 12));
  const rows = Math.round(clamp(Number(raw.rows ?? 4), 1, 10));
  const rolls = Math.round(clamp(Number(raw.rolls ?? 2), 1, 5));
  const twist = clamp(Number(raw.twist ?? 1.5), 0.1, 4);
  const glitchAmp = clamp((Number(raw.glitch_intensity ?? 75) / 100) * 0.12, 0.02, 0.25);
  const rgbShift = clamp((Number(raw.rgb_shift ?? 60) / 100) * 0.04, 0.005, 0.08);
  const durationSec = clamp(Number(raw.durationSec ?? raw.duration ?? 0.6), 0.1, 5);
  return { feather, angleDeg, invert, bands, cols, rows, rolls, twist, glitchAmp, rgbShift, durationSec };
}

export function resolveTransitionShaderSpec(
  id: string,
  raw: Readonly<Record<string, number | string | boolean>>
): TransitionShaderSpec {
  const np = normalizeTransitionParams(raw, id === 'transition:curtain' ? 90 : id === 'transition:wipe-left' ? 0 : 35);
  const rad = (np.angleDeg * Math.PI) / 180;

  if (id === 'transition:dissolve') return { family: 'optics', mode: 0, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:film-dissolve') return { family: 'optics', mode: 1, p0: np.feather, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:additive-dissolve') return { family: 'optics', mode: 2, p0: np.feather, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:non-additive-dissolve') return { family: 'optics', mode: 3, p0: np.feather, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:luma-wipe') return { family: 'optics', mode: 4, p0: np.feather, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:dip-black') return { family: 'optics', mode: 5, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:dip-white') return { family: 'optics', mode: 6, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:tv-shutoff') return { family: 'optics', mode: 7, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:mix-blur' || id === 'transition:ae-dir-blur-cut') {
    return { family: 'optics', mode: 8, p0: rad, p1: 0, p2: 0, p3: 0 };
  }
  if (id.includes('whip-') || id.includes('slide-') || id.includes('push-')) {
    const isH = id.includes('left') || id.includes('right');
    const dir = id.includes('right') || id.includes('down') ? -1 : 1;
    return { family: 'optics', mode: 9, p0: isH ? 0 : 1, p1: dir, p2: id.startsWith('transition:whip-') ? 1 : 0, p3: 0 };
  }
  if (
    id === 'transition:zoom-in' || id === 'transition:zoom-out' ||
    id === 'transition:spin-cw' || id === 'transition:spin-ccw' ||
    id === 'transition:rotate-zoom' || id === 'transition:ae-cc-radial-scale'
  ) {
    const spin = id === 'transition:rotate-zoom' ? Math.PI * 0.5 : id === 'transition:spin-cw' ? Math.PI : id === 'transition:spin-ccw' ? -Math.PI : 0;
    const kZ = id === 'transition:ae-cc-radial-scale' ? 2.1 : id === 'transition:rotate-zoom' ? 2.6 : (id === 'transition:spin-cw' || id === 'transition:spin-ccw') ? 0.55 : 1.5;
    return { family: 'optics', mode: 10, p0: id === 'transition:zoom-out' ? 1 : 0, p1: kZ, p2: spin, p3: 0 };
  }
  if (id === 'transition:chromatic-zoom' || id === 'transition:vr-chroma-leaks') {
    return { family: 'optics', mode: 11, p0: 0, p1: id === 'transition:vr-chroma-leaks' ? 1.15 : 1.4, p2: id === 'transition:vr-chroma-leaks' ? 0.045 : 0.03, p3: 0 };
  }
  if (id === 'transition:film-roll') return { family: 'optics', mode: 12, p0: np.rolls, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:ae-optics-comp') return { family: 'optics', mode: 13, p0: 1.35, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:vr-mobius-zoom') return { family: 'optics', mode: 14, p0: np.twist, p1: 1.4, p2: 0, p3: 0 };

  if (id === 'transition:3d-cube') return { family: 'geom3d', mode: 1, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:page-curl') return { family: 'geom3d', mode: 2, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:3d-flip' || id === 'transition:ae-card-wipe' || id === 'transition:ae-cc-grid-wipe') {
    const single = id === 'transition:3d-flip';
    return { family: 'geom3d', mode: 3, p0: single ? 1 : np.cols, p1: single ? 1 : np.rows, p2: id === 'transition:ae-cc-grid-wipe' ? 0.7 : 0.45, p3: 0 };
  }
  if (id === 'transition:glitch-cut' || id === 'transition:glitch-rgb-tear') {
    return { family: 'geom3d', mode: 5, p0: id === 'transition:glitch-rgb-tear' ? np.glitchAmp : 0.08, p1: np.rgbShift, p2: 0, p3: 0 };
  }
  if (id === 'transition:ripple-dissolve' || id === 'transition:liquid-warp') {
    return { family: 'geom3d', mode: 6, p0: id === 'transition:liquid-warp' ? 16 : 24, p1: 0, p2: 0, p3: 0 };
  }
  if (id === 'transition:morph-cut') return { family: 'geom3d', mode: 7, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:mosaic') return { family: 'geom3d', mode: 8, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:band-slide') return { family: 'geom3d', mode: 9, p0: np.bands, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:ae-cc-scale-wipe') return { family: 'geom3d', mode: 10, p0: rad, p1: 6, p2: 0, p3: 0 };
  if (id === 'transition:ae-cc-twister') return { family: 'geom3d', mode: 11, p0: 0, p1: 0, p2: 0, p3: 0 };
  if (id === 'transition:ae-shatter-poly') return { family: 'geom3d', mode: 12, p0: np.cols, p1: np.rows, p2: 0, p3: 0 };
  if (id === 'transition:ae-turbulent-dissolve' || id === 'transition:ink-blot') {
    return { family: 'geom3d', mode: 13, p0: id === 'transition:ae-turbulent-dissolve' ? 0.11 : 0.07, p1: np.invert ? 1 : 0, p2: 0, p3: 0 };
  }

  let sdfSub = 7;
  if (id === 'transition:iris-round') sdfSub = 1;
  else if (id === 'transition:iris-diamond') sdfSub = 2;
  else if (id === 'transition:split-quad') sdfSub = 3;
  else if (id === 'transition:doors-open' || id === 'transition:doors-close' || id === 'transition:barn-doors-v') sdfSub = 4;
  else if (id === 'transition:blinds-h' || id === 'transition:blinds-v') sdfSub = 5;
  else if (id === 'transition:clock-wipe') sdfSub = 6;
  else if (id === 'transition:camera-shutter') sdfSub = 8;
  else if (id === 'transition:heart-mask') sdfSub = 9;
  else if (id === 'transition:star-mask') sdfSub = 10;
  else if (id === 'transition:ae-cc-jaws') sdfSub = 11;

  const p2 = sdfSub === 4 ? (id === 'transition:doors-close' ? 1 : 0) : (sdfSub === 5 || sdfSub === 8 || sdfSub === 11) ? np.bands : np.angleDeg;
  const p3 = id === 'transition:ae-cc-light-wipe' ? 2 : (id === 'transition:barn-doors-v' || id === 'transition:blinds-h') ? 1 : np.invert ? 4 : 0;
  return { family: 'geom3d', mode: 4, p0: sdfSub, p1: np.feather, p2, p3 };
}
