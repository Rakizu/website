// SPDX-License-Identifier: MIT

export function timeStretchPcm(input: Float32Array, rawRate: number, sampleRate = 48_000): Float32Array {
  const rate = Math.max(0.25, Math.min(4.0, Number.isFinite(rawRate) ? rawRate : 1));
  if (input.length === 0) return new Float32Array(0);
  if (Math.abs(rate - 1) < 1e-4) return new Float32Array(input);

  const outLen = Math.max(1, Math.round(input.length / rate));
  if (input.length < 256 || sampleRate <= 0) {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i += 1) {
      const idx = Math.min(input.length - 1, Math.floor(i * rate));
      out[i] = input[idx];
    }
    return out;
  }

  const winSize = Math.min(1024, input.length);
  const hopOut = Math.max(128, Math.floor(winSize / 2));
  const searchRadius = 48;
  const win = new Float32Array(winSize);
  for (let i = 0; i < winSize; i += 1) {
    win[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (winSize - 1)));
  }

  const out = new Float32Array(outLen);
  const norm = new Float32Array(outLen);

  for (let outPos = 0; outPos < outLen; outPos += hopOut) {
    const nominalIn = Math.min(input.length - winSize, Math.max(0, Math.round(outPos * rate)));
    let bestIn = nominalIn;
    if (outPos > 0 && norm[outPos] > 1e-3) {
      let bestScore = -Infinity;
      const minIn = Math.max(0, nominalIn - searchRadius);
      const maxIn = Math.min(input.length - winSize, nominalIn + searchRadius);
      for (let cand = minIn; cand <= maxIn; cand += 4) {
        let corr = 0;
        for (let k = 0; k < Math.min(128, outLen - outPos); k += 4) {
          corr += (out[outPos + k] / norm[outPos + k]) * input[cand + k];
        }
        if (corr > bestScore) {
          bestScore = corr;
          bestIn = cand;
        }
      }
    }

    const writeSpan = Math.min(winSize, outLen - outPos);
    for (let k = 0; k < writeSpan; k += 1) {
      const w = win[k];
      out[outPos + k] += input[bestIn + k] * w;
      norm[outPos + k] += w;
    }
  }

  for (let i = 0; i < outLen; i += 1) {
    if (norm[i] > 1e-6) out[i] = Math.max(-1, Math.min(1, out[i] / norm[i]));
  }
  return out;
}
