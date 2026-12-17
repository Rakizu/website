// SPDX-License-Identifier: MIT

import type { ExcatDocument } from '../core/types';
import { attachEndedAudioCleanup, IdleAudioSuspendTimer, readExtrapolatedAudioSec } from './audio-clock-sync';
import { buildAudioBufferFromMonoPcm, computeRealtimeAudioPrepKey, getOrBuildRawAudioBuffer } from './audio-buffer-store';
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
  private tailTimers: ReturnType<typeof setTimeout>[] = [];
  private readonly idleSuspend = new IdleAudioSuspendTimer();
  private readonly vuBufL = new Uint8Array(256);
  private readonly vuBufR = new Uint8Array(256);
  private wasPlaying = false;
  private lastDoc: ExcatDocument | null = null;
  private lastShuttleRate = 1;
  private lastSignature = '';
  private lastPlayheadSec = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    this.idleSuspend.cancel();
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
    if (key === 'raw') return getOrBuildRawAudioBuffer(ctx, raw);
    let map = this.bufferCache.get(raw);
    if (!map) { map = new Map(); this.bufferCache.set(raw, map); }
    const cached = map.get(key);
    if (cached) return cached;
    const buf = buildAudioBufferFromMonoPcm(ctx, makePcm(), 48_000);
    if (map.size >= 8) map.clear();
    map.set(key, buf);
    return buf;
  }

  unlockFromGesture(): void { this.ensureContext(); }

  stopAll(armIdle = true): void {
    for (const tid of this.tailTimers) clearTimeout(tid);
    for (const s of this.activeSources) { s.onended = null; try { s.stop(); } catch { /* ignore */ } try { s.disconnect(); } catch { /* ignore */ } }
    for (const o of this.activeOscs) { try { o.stop(); } catch { /* ignore */ } try { o.disconnect(); } catch { /* ignore */ } }
    for (const n of this.activeNodes) { try { n.disconnect(); } catch { /* ignore */ } }
    this.tailTimers = []; this.activeSources = []; this.activeOscs = []; this.activeNodes = [];
    if (armIdle) this.idleSuspend.arm(this.ctx);
  }

  private scheduleClip(ctx: AudioContext, spec: AudioClipRenderSpec, pcm: Float32Array, playheadSec: number, shuttleAbs: number): void {
    if (spec.startSec + spec.durationSec <= playheadSec) return;
    const whenOffset = Math.max(0, spec.startSec - playheadSec) / shuttleAbs;
    const alreadyInSec = Math.max(0, playheadSec - spec.startSec);
    const prof = resolveVoiceProfile(spec.voiceEffectRaw);
    const meta = computeRealtimeAudioPrepKey(spec, prof.pitchSemitones ?? 0);
    const offsetSec = meta.hasCurve ? alreadyInSec : spec.sourceInSec + alreadyInSec * spec.rate;
    const remSec = Math.max(0.01, (spec.durationSec - alreadyInSec) * (meta.hasCurve ? 1 : spec.rate));
    const buf = this.getAudioBuffer(ctx, pcm, meta.key, () => prepareRealtimeClipPcm(pcm, spec, meta.semi).pcm);
    if (offsetSec >= buf.duration) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = spec.loop;
    src.playbackRate.value = Math.max(0.25, Math.min(4, (meta.hasCurve ? 1 : spec.rate) * shuttleAbs));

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
    attachEndedAudioCleanup({
      src, gainNode, chainNodes: chain.nodes, chainOscs: chain.oscs,
      activeSources: this.activeSources, activeNodes: this.activeNodes, activeOscs: this.activeOscs,
      tailTimers: this.tailTimers, tailExtendSec: chain.tailExtendSec,
    });
  }

  sync(doc: ExcatDocument, playheadSec: number, playing: boolean, shuttleRate: number, pcmMap: Map<string, Float32Array>): void {
    if (!playing || shuttleRate <= 0) {
      if (this.wasPlaying) this.stopAll(true);
      this.wasPlaying = false;
      this.lastDoc = null;
      this.lastPlayheadSec = playheadSec;
      return;
    }
    const jumped = Math.abs(playheadSec - this.lastPlayheadSec) > 0.28;
    if (this.wasPlaying && this.lastDoc === doc && this.lastShuttleRate === shuttleRate && !jumped) {
      this.lastPlayheadSec = playheadSec;
      return;
    }
    const specs = collectAudioClipSpecs(doc);
    const sig = `${doc.activeSequenceId}:${specs.map((s) => `${s.clipId}@${s.startSec}:${s.volume}:${s.voiceEffect}:${s.voiceCleanup}`).join('|')}`;
    if (!this.wasPlaying || sig !== this.lastSignature || jumped) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.stopAll(false);
      for (const spec of specs) {
        const pcm = pcmMap.get(spec.mediaId);
        if (pcm) this.scheduleClip(ctx, spec, pcm, playheadSec, Math.max(0.25, shuttleRate));
      }
      this.lastSignature = sig;
    }
    this.wasPlaying = true;
    this.lastDoc = doc;
    this.lastShuttleRate = shuttleRate;
    this.lastPlayheadSec = playheadSec;
  }

  readStereoLevels(): StereoLevels {
    if (!this.wasPlaying || !this.analyserL || !this.analyserR) return { leftNorm: 0, rightNorm: 0 };
    const samplePeak = (node: AnalyserNode, buf: Uint8Array<ArrayBuffer>) => {
      node.getByteTimeDomainData(buf);
      let pk = 0;
      for (let i = 0; i < buf.length; i += 1) { const d = Math.abs(buf[i] - 128) / 128; if (d > pk) pk = d; }
      return Math.min(1, pk * 1.4);
    };
    return { leftNorm: samplePeak(this.analyserL, this.vuBufL), rightNorm: samplePeak(this.analyserR, this.vuBufR) };
  }

  readBandEnergy(minHz = 20, maxHz = 120): number { return this.reactiveEngine?.getBandEnergy(minHz, maxHz) ?? 0; }
  getActiveNodeCount(): number { return this.activeSources.length + this.activeNodes.length + this.activeOscs.length; }
  getOutputTimestampSec(): number | null { return readExtrapolatedAudioSec(this.ctx, this.wasPlaying, this.activeSources.length); }

  dispose(): void {
    this.idleSuspend.cancel();
    this.stopAll(false);
    if (this.ctx) { void this.ctx.close().catch(() => undefined); this.ctx = null; }
  }
}
