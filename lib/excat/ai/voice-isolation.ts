// SPDX-License-Identifier: MIT

export interface VoiceIsolationOptions {
  readonly vocalGain: number;
  readonly backgroundGain: number;
}

export function isolateVocalPcm(
  pcm: Float32Array,
  sampleRate = 48_000,
  opts: VoiceIsolationOptions = { vocalGain: 1.0, backgroundGain: 0.1 }
): Float32Array {
  const out = new Float32Array(pcm.length);
  if (pcm.length === 0) return out;

  const dt = 1 / Math.max(1000, sampleRate);
  const rcHp = 1 / (2 * Math.PI * 190);
  const alphaHp = rcHp / (rcHp + dt);
  const rcLp = 1 / (2 * Math.PI * 3600);
  const alphaLp = dt / (rcLp + dt);

  let prevIn = 0;
  let hpOut = 0;
  let lpOut = 0;

  for (let i = 0; i < pcm.length; i += 1) {
    const x = pcm[i];
    hpOut = alphaHp * (hpOut + x - prevIn);
    prevIn = x;
    lpOut = lpOut + alphaLp * (hpOut - lpOut);

    const vocal = lpOut;
    const background = x - vocal;
    const mixed = vocal * opts.vocalGain + background * opts.backgroundGain;
    out[i] = Math.max(-1, Math.min(1, mixed));
  }
  return out;
}
