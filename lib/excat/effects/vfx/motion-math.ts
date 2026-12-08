// SPDX-License-Identifier: MIT

/** Computes rotation and aspect-ratio safe zoom scale to prevent black border cropping. */
export function computeRotationAwareAutoZoom(
  rangeAmplitudePct: number,
  rotationRad: number,
  canvasW: number,
  canvasH: number
): number {
  const safeW = Math.max(1, canvasW);
  const safeH = Math.max(1, canvasH);
  const aspect = Math.max(safeW / safeH, safeH / safeW);
  const rotZoom = Math.abs(Math.cos(rotationRad)) + Math.abs(Math.sin(rotationRad)) * aspect;
  const ampZoom = 1 + Math.max(0, rangeAmplitudePct) * 0.003;
  return Number(Math.max(ampZoom, rotZoom).toFixed(4));
}

export function easeOutCubic(u: number): number {
  const t = Math.max(0, Math.min(1, u));
  return 1 - Math.pow(1 - t, 3);
}
