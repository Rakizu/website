// SPDX-License-Identifier: MIT

export type BuiltInSfxKind = 'whoosh' | 'pop' | 'impact' | 'chime';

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

export function synthesizeBuiltInSfx(kind: BuiltInSfxKind, sampleRate = 48_000): Float32Array {
  const durations: Record<BuiltInSfxKind, number> = { whoosh: 0.45, pop: 0.14, impact: 0.55, chime: 0.65 };
  const len = Math.max(1, Math.round(durations[kind] * sampleRate));
  const out = new Float32Array(len);

  for (let i = 0; i < len; i += 1) {
    const t = i / sampleRate;
    const u = i / len;
    if (kind === 'whoosh') {
      const env = Math.sin(Math.PI * u);
      const hash = (((Math.imul(i + 7, 1664525) + 1013904223) >>> 16) & 255) / 127.5 - 1;
      const sweep = Math.sin(2 * Math.PI * (90 + 380 * u) * t);
      out[i] = Math.max(-1, Math.min(1, env * (0.45 * hash + 0.35 * sweep)));
    } else if (kind === 'pop') {
      const env = Math.exp(-t * 32);
      const freq = 620 - 380 * u;
      out[i] = Math.max(-1, Math.min(1, env * Math.sin(2 * Math.PI * freq * t) * 0.85));
    } else if (kind === 'impact') {
      const env = Math.exp(-t * 8.5);
      const sub = Math.sin(2 * Math.PI * (120 * Math.exp(-t * 6) + 38) * t);
      out[i] = Math.max(-1, Math.min(1, env * sub * 0.92));
    } else {
      const env = Math.exp(-t * 5.2);
      const tone = 0.6 * Math.sin(2 * Math.PI * 880 * t) + 0.35 * Math.sin(2 * Math.PI * 1318.5 * t);
      out[i] = Math.max(-1, Math.min(1, env * tone));
    }
  }
  return out;
}
