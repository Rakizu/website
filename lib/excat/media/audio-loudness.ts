// SPDX-License-Identifier: MIT

/** Pre-scan ITU-R BS.1770 inspired K-weighted loudness estimator and LUFS normalizer. */
function applyKWeightFilter(input: Float32Array, sampleRate: number): Float32Array {
  const out = new Float32Array(input.length);
  const dt = 1 / Math.max(8000, sampleRate);
  const rcHp = 1 / (2 * Math.PI * 60);
  const alphaHp = rcHp / (rcHp + dt);
  let prevIn = 0;
  let hp = 0;
  for (let i = 0; i < input.length; i += 1) {
    const x = input[i];
    hp = alphaHp * (hp + x - prevIn);
    prevIn = x;
    out[i] = hp * 1.15;
  }
  return out;
}

export function measureIntegratedLufs(pcm: Float32Array, sampleRate = 48_000): number {
  if (pcm.length === 0) return -70;
  const weighted = applyKWeightFilter(pcm, sampleRate);
  const blockSamples = Math.max(128, Math.round(sampleRate * 0.4));
  const step = Math.max(64, Math.round(blockSamples * 0.25));
  const powers: number[] = [];

  for (let start = 0; start < weighted.length; start += step) {
    const end = Math.min(weighted.length, start + blockSamples);
    let sumSq = 0;
    for (let i = start; i < end; i += 1) {
      const s = weighted[i];
      sumSq += s * s;
    }
    const meanSq = sumSq / Math.max(1, end - start);
    if (-0.691 + 10 * Math.log10(Math.max(1e-10, meanSq)) > -70) {
      powers.push(meanSq);
    }
  }
  if (powers.length === 0) return -70;
  const avg = powers.reduce((a, b) => a + b, 0) / powers.length;
  const relThreshold = avg * 0.1;
  const gated = powers.filter((p) => p >= relThreshold);
  const finalPower = gated.length > 0 ? gated.reduce((a, b) => a + b, 0) / gated.length : avg;
  return -0.691 + 10 * Math.log10(Math.max(1e-10, finalPower));
}

export function computeLufsMakeupGainDb(pcm: Float32Array, sampleRate = 48_000, targetLufs = -14): number {
  const clampedTarget = Math.max(-24, Math.min(-12, targetLufs));
  const measured = measureIntegratedLufs(pcm, sampleRate);
  if (measured <= -65) return 0;
  return Math.max(-18, Math.min(18, Number((clampedTarget - measured).toFixed(2))));
}

export function dbToLinearGain(db: number): number {
  return db <= -60 ? 0 : Math.pow(10, Math.min(24, db) / 20);
}
