// SPDX-License-Identifier: MIT

import { resolveVoiceProfile, type VoiceAudioProfile } from './voice-fx-presets';

export interface ChainHandle {
  readonly tail: AudioNode;
  readonly nodes: readonly AudioNode[];
  readonly oscs: readonly OscillatorNode[];
  readonly tailExtendSec: number;
}

function getRoomImpulse(ctx: AudioContext, cache: Map<string, AudioBuffer>, decaySec: number): AudioBuffer {
  const key = decaySec.toFixed(2);
  const hit = cache.get(key);
  if (hit) return hit;
  const len = Math.max(512, Math.round(ctx.sampleRate * Math.min(8, decaySec)));
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = ir.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const decay = Math.pow(1 - i / len, 2.4);
      const rnd = (Math.sin(i * 12.9898 + ch * 78.233) * 43758.5453) % 1;
      data[i] = (rnd * 2 - 1) * decay * 0.45;
    }
  }
  cache.set(key, ir);
  return ir;
}

export function buildWebAudioVoiceChain(
  ctx: AudioContext,
  src: AudioNode,
  mode: string,
  cleanup: boolean,
  irCache: Map<string, AudioBuffer>,
  pan = 0,
  overrides?: Partial<VoiceAudioProfile>
): ChainHandle {
  const base = resolveVoiceProfile(mode);
  const prof: VoiceAudioProfile = overrides ? { ...base, ...overrides } : base;
  const nodes: AudioNode[] = [];
  const oscs: OscillatorNode[] = [];
  let head: AudioNode = src;

  const pushBiquad = (type: BiquadFilterType, freq: number, q = 0.707, gainDb = 0) => {
    const bq = ctx.createBiquadFilter();
    bq.type = type;
    bq.frequency.value = freq;
    bq.Q.value = q;
    bq.gain.value = gainDb;
    head.connect(bq);
    nodes.push(bq);
    head = bq;
  };

  const hpHz = Math.max(cleanup ? 80 : 0, prof.highpassHz ?? 0);
  if (hpHz > 0) pushBiquad('highpass', hpHz, 0.707);
  if (prof.lowpassHz) pushBiquad('lowpass', prof.lowpassHz, 0.707);
  if (prof.peakHz && prof.peakGainDb) pushBiquad('peaking', prof.peakHz, prof.peakQ ?? 1.0, prof.peakGainDb);
  if (prof.formantShiftPct && Math.abs(prof.formantShiftPct) > 2) {
    const mul = Math.pow(2, prof.formantShiftPct / 200);
    for (const fBase of [650, 1550, 2600]) pushBiquad('peaking', fBase * mul, 2.2, prof.formantShiftPct > 0 ? 3.0 : -2.5);
  }

  if (prof.ringModHz) {
    const ringGain = ctx.createGain();
    ringGain.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.frequency.value = prof.ringModHz;
    osc.connect(ringGain.gain);
    head.connect(ringGain);
    osc.start();
    oscs.push(osc);
    nodes.push(ringGain);
    head = ringGain;
  }

  let tailExtendSec = 0;
  if (prof.reverbSec && prof.reverbMix && typeof ctx.createConvolver === 'function') {
    const bus = ctx.createGain();
    const wet = ctx.createGain();
    wet.gain.value = prof.reverbMix;
    const conv = ctx.createConvolver();
    conv.buffer = getRoomImpulse(ctx, irCache, prof.reverbSec);
    head.connect(bus);
    head.connect(conv);
    conv.connect(wet);
    wet.connect(bus);
    nodes.push(conv, wet, bus);
    head = bus;
    tailExtendSec = Math.min(4, prof.reverbSec * 0.5);
  }

  if (prof.compressor && typeof ctx.createDynamicsCompressor === 'function') {
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;
    head.connect(comp);
    nodes.push(comp);
    head = comp;
  }

  if (Math.abs(pan) > 0.01 && typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    head.connect(panner);
    nodes.push(panner);
    head = panner;
  }
  return { tail: head, nodes, oscs, tailExtendSec };
}
