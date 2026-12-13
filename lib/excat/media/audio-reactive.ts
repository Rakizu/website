// SPDX-License-Identifier: MIT

/** Single shared DSP constants ensuring 1:1 parity between live AudioContext and offline export. */
export const AUDIO_DSP_CONSTANTS = {
  fftSize: 2048,
  defaultMinHz: 20,
  defaultMaxHz: 120,
  emaAlpha: 0.25,
  duckThresholdDb: -22,
  duckRatio: 4,
  duckAttackMs: 10,
  duckReleaseMs: 250,
} as const;

/** Live Web Audio FFT Band Energy extractor with EMA smoothing (0 React imports). */
export class AudioReactiveEngine {
  private readonly analyser: AnalyserNode;
  private readonly freqData: Uint8Array<ArrayBuffer>;
  private smoothedEnergy = 0;

  constructor(private readonly ctx: BaseAudioContext, source?: AudioNode | null, fftSize: number = AUDIO_DSP_CONSTANTS.fftSize) {
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = fftSize;
    if (source) source.connect(this.analyser);
    this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));
  }

  connectSource(source: AudioNode): void {
    source.connect(this.analyser);
  }

  getBandEnergy(
    minHz: number = AUDIO_DSP_CONSTANTS.defaultMinHz,
    maxHz: number = AUDIO_DSP_CONSTANTS.defaultMaxHz,
    alpha: number = AUDIO_DSP_CONSTANTS.emaAlpha
  ): number {
    this.analyser.getByteFrequencyData(this.freqData);
    const binHz = this.ctx.sampleRate / this.analyser.fftSize;
    const k1 = Math.max(0, Math.floor(minHz / binHz));
    const k2 = Math.min(this.freqData.length - 1, Math.ceil(maxHz / binHz));
    let sum = 0;
    for (let k = k1; k <= k2; k += 1) sum += this.freqData[k] / 255;
    const raw = sum / Math.max(1, k2 - k1 + 1);
    this.smoothedEnergy = alpha * raw + (1 - alpha) * this.smoothedEnergy;
    return this.smoothedEnergy;
  }
}

/** Deterministic offline Hann-windowed band energy with EMA smoothing matching live FFT parity. */
export function computeBandEnergyEnvelope(
  pcm: Float32Array,
  sampleRate = 48_000,
  fps = 30,
  minHz: number = AUDIO_DSP_CONSTANTS.defaultMinHz,
  maxHz: number = AUDIO_DSP_CONSTANTS.defaultMaxHz,
  alpha: number = AUDIO_DSP_CONSTANTS.emaAlpha
): Float32Array {
  if (pcm.length === 0 || sampleRate <= 0) return new Float32Array(1);
  const hop = Math.max(128, Math.round(sampleRate / Math.max(1, fps)));
  const fftN = 256;
  const totalFrames = Math.max(1, Math.ceil(pcm.length / hop));
  const out = new Float32Array(totalFrames);
  const k1 = Math.max(1, Math.floor((minHz * fftN) / sampleRate));
  const k2 = Math.min(fftN / 2 - 1, Math.ceil((maxHz * fftN) / sampleRate));
  let ema = 0;

  for (let f = 0; f < totalFrames; f += 1) {
    const start = f * hop;
    let bandSum = 0;
    for (let k = k1; k <= k2; k += 1) {
      let re = 0, im = 0;
      const wStep = (2 * Math.PI * k) / fftN;
      for (let n = 0; n < fftN; n += 1) {
        const idx = start + n;
        if (idx >= pcm.length) break;
        const hann = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (fftN - 1)));
        const s = pcm[idx] * hann;
        re += s * Math.cos(wStep * n);
        im -= s * Math.sin(wStep * n);
      }
      bandSum += Math.min(1, Math.hypot(re, im) / (fftN * 0.25));
    }
    const raw = bandSum / Math.max(1, k2 - k1 + 1);
    ema = alpha * raw + (1 - alpha) * ema;
    out[f] = ema;
  }
  return out;
}

/** Sidechain Auto-Ducking envelope follower (tau_attack=10ms, tau_release=250ms, threshold+ratio dB). */
export function computeSidechainDuckEnvelope(
  sidechainPcm: Float32Array,
  sampleRate = 48_000,
  thresholdDb: number = AUDIO_DSP_CONSTANTS.duckThresholdDb,
  ratio: number = AUDIO_DSP_CONSTANTS.duckRatio,
  attackMs: number = AUDIO_DSP_CONSTANTS.duckAttackMs,
  releaseMs: number = AUDIO_DSP_CONSTANTS.duckReleaseMs
): Float32Array {
  const out = new Float32Array(sidechainPcm.length);
  const sr = Math.max(8000, sampleRate);
  const aAtk = Math.exp(-1 / (sr * (Math.max(1, attackMs) / 1000)));
  const aRel = Math.exp(-1 / (sr * (Math.max(5, releaseMs) / 1000)));
  let env = 0;

  for (let i = 0; i < sidechainPcm.length; i += 1) {
    const absX = Math.abs(sidechainPcm[i]);
    const coeff = absX > env ? aAtk : aRel;
    env = coeff * env + (1 - coeff) * absX;
    const levelDb = 20 * Math.log10(env + 1e-6);
    out[i] = levelDb > thresholdDb
      ? Math.pow(10, ((thresholdDb - levelDb) * (1 - 1 / Math.max(1, ratio))) / 20)
      : 1;
  }
  return out;
}
