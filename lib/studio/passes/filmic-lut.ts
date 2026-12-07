function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export interface FilmicLutParams {
  exposure: number;
  contrast: number;
  shadows: number;
  highlights: number;
  matteBlacks: number;
}

/**
 * Builds a 256-entry filmic luminance LUT with smooth highlight shoulder compression.
 */
export function buildFilmicToneLut(params: FilmicLutParams): Uint8Array {
  const lut = new Uint8Array(256);
  const expShift = params.exposure * 0.0055;
  const shadowBoost = params.shadows * 0.0042;
  const highlightPull = params.highlights * 0.0042;
  const contrastAmt = params.contrast * 0.006;
  const floorVal = Math.max(0, Math.min(24, params.matteBlacks));

  for (let i = 0; i < 256; i += 1) {
    let x = i / 255;

    if (expShift !== 0) {
      const shoulder = expShift > 0 ? 1 - x * 0.55 : 1 - (1 - x) * 0.35;
      x = Math.max(0, Math.min(1, x + expShift * shoulder));
    }

    if (shadowBoost !== 0) {
      const bell = Math.exp(-Math.pow((x - 0.22) / 0.24, 2));
      x = Math.max(0, Math.min(1, x + shadowBoost * bell));
    }

    if (highlightPull !== 0) {
      const bell = Math.exp(-Math.pow((x - 0.82) / 0.22, 2));
      x = Math.max(0, Math.min(1, x + highlightPull * bell));
    }

    if (contrastAmt !== 0) {
      const sCurve = x - 0.18 * contrastAmt * Math.sin(2 * Math.PI * x);
      x = Math.max(0, Math.min(1, sCurve));
    }

    // Soft highlight roll-off above 0.86 to keep bright uniforms natural.
    if (x > 0.86) {
      const excess = (x - 0.86) / 0.14;
      x = 0.86 + 0.14 * (excess / (1 + 0.16 * excess));
    }

    const lifted = floorVal + x * (255 - floorVal);
    lut[i] = clamp255(lifted);
  }

  return lut;
}

/**
 * Enriches dull environmental colors while protecting human skin tones from orange/neon clipping.
 */
export function applySkinProtectedVibrance(
  r: number,
  g: number,
  b: number,
  vibrance: number
): [number, number, number] {
  if (Math.abs(vibrance) < 0.5) return [r, g, b];

  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC > 0 ? (maxC - minC) / maxC : 0;

  const isSkinTone =
    r > g &&
    g >= b &&
    r - b > 12 &&
    r / Math.max(1, g) <= 1.75 &&
    g / Math.max(1, b) <= 1.65;

  let gain = vibrance * 0.012;
  if (gain > 0) {
    gain *= 1 - sat * 0.55;
    if (isSkinTone) gain *= 0.28;
  } else {
    gain *= 0.85;
  }

  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const factor = Math.max(0, 1 + gain);
  return [
    lum + (r - lum) * factor,
    lum + (g - lum) * factor,
    lum + (b - lum) * factor,
  ];
}

export function applySplitToning(
  r: number,
  g: number,
  b: number,
  lum01: number,
  shadowTint: [number, number, number],
  highlightTint: [number, number, number]
): [number, number, number] {
  const sW = 1 - smoothstep(0.08, 0.5, lum01);
  const hW = smoothstep(0.5, 0.92, lum01);
  return [
    r + shadowTint[0] * sW + highlightTint[0] * hW,
    g + shadowTint[1] * sW + highlightTint[1] * hW,
    b + shadowTint[2] * sW + highlightTint[2] * hW,
  ];
}
