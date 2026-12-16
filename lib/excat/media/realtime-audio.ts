// SPDX-License-Identifier: MIT

import type { ExcatDocument } from '../core/types';
import { collectAudioClipSpecs, type AudioClipRenderSpec } from './audio-graph';
import { dbToLinearGain } from './audio-loudness';
import { AudioReactiveEngine } from './audio-reactive';
import { applyRealtimeClipFades, prepareRealtimeClipPcm } from './audio-speed-map';
import { resolveVoiceProfile } from './voice-fx-presets';
import { buildWebAudioVoiceChain } from './web-audio-chain';

export interface StereoLevels {
  readonly leftNorm: number;
  readonly rightNorm: number;
}

export class ExcatRealtimeAudioEngine {
  private ctx: AudioContext | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private reactiveEngine: AudioReactiveEngine | null = null;
  private bufferCache = new WeakMap<Float32Array, Map<string, AudioBuffer>>();
  private irCache = new Map<string, AudioBuffer>();
  private activeNodes: AudioNode[] = [];
  private activeOscs: OscillatorNode[] = [];
  private activeSources: AudioBufferSourceNode[] = [];
  private tailTimers: number[] = [];
  private wasPlaying = false;
  private lastSignature = '';
  private lastPlayheadSec = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      try { this.ctx = new AudioContext({ latencyHint: 'interactive' }); } catch { this.ctx = new AudioContext(); }
      const splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 256;
      this.analyserR.fftSize = 256;
      splitter.connect(this.analyserL, 0);
      splitter.connect(this.analyserR, 1);
      splitter.connect(this.ctx.destination);
      this.reactiveEngine = new AudioReactiveEngine(this.ctx, splitter);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  private getAudioBuffer(ctx: AudioContext, raw: Float32Array, key: string, makePcm: () => Float32Array): AudioBuffer {
    let map = this.bufferCache.get(raw);
    if (!map) { map = new Map(); this.bufferCache.set(raw, map); }
    const cached = map.get(key);
    if (cached) return cached;
    const pcm = makePcm();
    const buf = ctx.createBuffer(1, pcm.length, 48_000);
    buf.copyToChannel(new Float32Array(pcm), 0);
    if (map.size >= 8) map.clear();
    map.set(key, buf);
    return buf;
  }

  stopAll(): void {
    for (const tid of this.tailTimers) clearTimeout(tid);
    for (const s of this.activeSources) { try { s.stop(); } catch { /* ignore */ } try { s.disconnect(); } catch { /* ignore */ } }
    for (const o of this.activeOscs) { try { o.stop(); } catch { /* ignore */ } try { o.disconnect(); } catch { /* ignore */ } }
    for (const n of this.activeNodes) { try { n.disconnect(); } catch { /* ignore */ } }
    this.tailTimers = []; this.activeSources = []; this.activeOscs = []; this.activeNodes = [];
  }

  private scheduleClip(ctx: AudioContext, spec: AudioClipRenderSpec, pcm: Float32Array, playheadSec: number, shuttleAbs: number): void {
    if (spec.startSec + spec.durationSec <= playheadSec) return;
    const whenOffset = Math.max(0, spec.startSec - playheadSec) / shuttleAbs;
    const alreadyInSec = Math.max(0, playheadSec - spec.startSec);
    const prof = resolveVoiceProfile(spec.voiceEffectRaw);
    const prep = prepareRealtimeClipPcm(pcm, spec, prof.pitchSemitones ?? 0);
    const offsetSec = prep.curveBaked ? alreadyInSec : spec.sourceInSec + alreadyInSec * spec.rate;
    const remSec = Math.max(0.01, (spec.durationSec - alreadyInSec) * (prep.curveBaked ? 1 : spec.rate));
    const buf = this.getAudioBuffer(ctx, pcm, prep.key, () => prep.pcm);
    if (offsetSec >= buf.duration) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = spec.loop;
    src.playbackRate.value = Math.max(0.25, Math.min(4, (prep.curveBaked ? 1 : spec.rate) * shuttleAbs));

    const baseGain = Math.max(0, Math.min(3, spec.volume * dbToLinearGain(spec.cachedLufsGainDb)));
    const gainNode = ctx.createGain();
    gainNode.gain.value = baseGain;
    applyRealtimeClipFades(gainNode.gain, baseGain, ctx.currentTime + whenOffset, alreadyInSec, spec.durationSec, spec.fadeInSec, spec.fadeOutSec, shuttleAbs);
    const chain = buildWebAudioVoiceChain(ctx, src, spec.voiceEffectRaw, spec.voiceCleanup, this.irCache, spec.pan);
    chain.tail.connect(gainNode);
    gainNode.connect(ctx.destination);
    if (this.analyserL && this.analyserR) {
      gainNode.connect(this.analyserL);
      gainNode.connect(this.analyserR);
    }

    const playDur = Math.min(remSec, buf.duration - offsetSec);
    src.start(ctx.currentTime + whenOffset, offsetSec, spec.loop ? remSec : playDur);
    this.activeSources.push(src);
    this.activeOscs.push(...chain.oscs);
    this.activeNodes.push(...chain.nodes, gainNode);
    if (chain.tailExtendSec > 0 && typeof window !== 'undefined') {
      const cleanupDelayMs = Math.round((whenOffset + playDur + chain.tailExtendSec) * 1000);
      this.tailTimers.push(window.setTimeout(() => {
        for (const n of chain.nodes) { try { n.disconnect(); } catch { /* ignore */ } }
      }, cleanupDelayMs));
    }
  }

  sync(doc: ExcatDocument, playheadSec: number, playing: boolean, shuttleRate: number, pcmMap: Map<string, Float32Array>): void {
    if (!playing || shuttleRate <= 0) {
      if (this.wasPlaying) this.stopAll();
      this.wasPlaying = false;
      this.lastPlayheadSec = playheadSec;
      return;
    }
    const specs = collectAudioClipSpecs(doc);
    const sig = `${doc.activeSequenceId}:${specs.map((s) => `${s.clipId}@${s.startSec}:${s.volume}:${s.voiceEffect}:${s.voiceCleanup}`).join('|')}`;
    const jumped = Math.abs(playheadSec - this.lastPlayheadSec) > 0.28;
    if (!this.wasPlaying || sig !== this.lastSignature || jumped) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.stopAll();
      for (const spec of specs) {
        const pcm = pcmMap.get(spec.mediaId);
        if (pcm) this.scheduleClip(ctx, spec, pcm, playheadSec, Math.max(0.25, shuttleRate));
      }
      this.lastSignature = sig;
    }
    this.wasPlaying = true;
    this.lastPlayheadSec = playheadSec;
  }

  readStereoLevels(): StereoLevels {
    if (!this.wasPlaying || !this.analyserL || !this.analyserR) return { leftNorm: 0, rightNorm: 0 };
    const samplePeak = (node: AnalyserNode) => {
      const arr = new Uint8Array(node.fftSize);
      node.getByteTimeDomainData(arr);
      let pk = 0;
      for (let i = 0; i < arr.length; i += 1) {
        const d = Math.abs(arr[i] - 128) / 128;
        if (d > pk) pk = d;
      }
      return Math.min(1, pk * 1.4);
    };
    return { leftNorm: samplePeak(this.analyserL), rightNorm: samplePeak(this.analyserR) };
  }

  readBandEnergy(minHz = 20, maxHz = 120): number {
    return this.reactiveEngine?.getBandEnergy(minHz, maxHz) ?? 0;
  }

  getOutputTimestampSec(): number | null {
    if (!this.ctx || !this.wasPlaying || this.ctx.state !== 'running') return null;
    const ts = this.ctx.getOutputTimestamp?.().contextTime ?? this.ctx.currentTime ?? 0;
    return Number.isFinite(ts) && ts > 0 ? ts : null;
  }

  dispose(): void {
    this.stopAll();
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}

export function playPcmPreview(pcm: Float32Array, sampleRate = 48_000): void {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined' || pcm.length === 0) return;
  const ctx = new AudioContext();
  const buf = ctx.createBuffer(1, pcm.length, sampleRate);
  buf.copyToChannel(new Float32Array(pcm), 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.onended = () => { void ctx.close().catch(() => undefined); };
  src.start();
}
