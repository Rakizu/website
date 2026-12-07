function clampChannel(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

/**
 * Separable 3x3 luminance Unsharp Mask with noise threshold so faces stay crisp without grain.
 */
export function applyLuminanceUnsharpMask(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  amount: number,
  threshold = 4
): void {
  if (amount <= 0 || width < 3 || height < 3) return;

  const n = width * height;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    lum[i] = 0.2126 * data[idx] + 0.7152 * data[idx + 1] + 0.0722 * data[idx + 2];
  }

  const horiz = new Float32Array(n);
  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    horiz[row] = lum[row];
    for (let x = 1; x < width - 1; x += 1) {
      horiz[row + x] = (lum[row + x - 1] + 2 * lum[row + x] + lum[row + x + 1]) * 0.25;
    }
    horiz[row + width - 1] = lum[row + width - 1];
  }

  const blur = new Float32Array(n);
  for (let x = 0; x < width; x += 1) {
    blur[x] = horiz[x];
    for (let y = 1; y < height - 1; y += 1) {
      blur[y * width + x] =
        (horiz[(y - 1) * width + x] + 2 * horiz[y * width + x] + horiz[(y + 1) * width + x]) * 0.25;
    }
    blur[(height - 1) * width + x] = horiz[(height - 1) * width + x];
  }

  const gain = Math.min(1.35, amount / 42);
  for (let i = 0; i < n; i += 1) {
    const idx = i * 4;
    if (data[idx + 3] === 0) continue;

    const diff = lum[i] - blur[i];
    if (Math.abs(diff) <= threshold) continue;

    const delta = diff * gain;
    data[idx] = clampChannel(data[idx] + delta);
    data[idx + 1] = clampChannel(data[idx + 1] + delta);
    data[idx + 2] = clampChannel(data[idx + 2] + delta);
  }
}
