// SPDX-License-Identifier: MIT

export interface AudioSpectrumCache {
  readonly fps: number;
  readonly bandCount: number;
  readonly frames: readonly Float32Array[];
}

/** Deterministic pre-computed spectrum bins for live vs offline stk:audio-spectrum parity. */
export function computeAudioSpectrumBins(
  left: Float32Array,
  right: Float32Array,
  sampleRate = 48_000,
  fps = 30,
  bandCount = 24
): AudioSpectrumCache {
  const safeFps = Math.max(1, fps);
  const safeBands = Math.max(4, Math.min(64, bandCount));
  const hop = Math.max(128, Math.round(sampleRate / safeFps));
  const win = Math.min(2048, hop * 2);
  const totalFrames = Math.max(1, Math.ceil(left.length / hop));
  const frames: Float32Array[] = [];

  for (let f = 0; f < totalFrames; f += 1) {
    const start = f * hop;
    const bins = new Float32Array(safeBands);
    const segLen = Math.max(4, Math.floor(win / safeBands));
    for (let b = 0; b < safeBands; b += 1) {
      let sumSq = 0;
      let count = 0;
      const bStart = start + b * segLen;
      for (let i = 0; i < segLen; i += 2) {
        const idx = bStart + i;
        if (idx >= left.length) break;
        const mono = 0.5 * (left[idx] + (right[idx] ?? left[idx]));
        const mod = mono * Math.cos((2 * Math.PI * (b + 1) * i) / segLen);
        sumSq += mono * mono * 0.65 + mod * mod * 0.35;
        count += 1;
      }
      const rms = Math.sqrt(sumSq / Math.max(1, count));
      bins[b] = Math.min(1, rms * 2.8);
    }
    frames.push(bins);
  }
  return { fps: safeFps, bandCount: safeBands, frames };
}

export function sampleSpectrumAtTime(cache: AudioSpectrumCache, timeSec: number): Float32Array {
  if (cache.frames.length === 0) return new Float32Array(cache.bandCount);
  const idx = Math.max(0, Math.min(cache.frames.length - 1, Math.round(Math.max(0, timeSec) * cache.fps)));
  return cache.frames[idx];
}
