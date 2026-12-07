// SPDX-License-Identifier: MIT

import type { ExcatDocument } from '../core/types';
import { collectAudioClipSpecs, type AudioClipRenderSpec } from './audio-graph';

export interface StereoLevels {
  readonly leftNorm: number;
  readonly rightNorm: number;
}

export class ExcatRealtimeAudioEngine {
  private ctx: AudioContext | null = null;
  private analyserL: AnalyserNode | null = null;
  private analyserR: AnalyserNode | null = null;
  private bufferCache = new WeakMap<Float32Array, AudioBuffer>();
  private activeNodes: AudioNode[] = [];
  private activeSources: AudioBufferSourceNode[] = [];
  private wasPlaying = false;
  private lastSignature = '';
  private lastPlayheadSec = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const splitter = this.ctx.createChannelSplitter(2);
      this.analyserL = this.ctx.createAnalyser();
      this.analyserR = this.ctx.createAnalyser();
      this.analyserL.fftSize = 256;
      this.analyserR.fftSize = 256;
      splitter.connect(this.analyserL, 0);
      splitter.connect(this.analyserR, 1);
      splitter.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => undefined);
    return this.ctx;
  }

  private getAudioBuffer(ctx: AudioContext, pcm: Float32Array): AudioBuffer {
    const cached = this.bufferCache.get(pcm);
    if (cached) return cached;
    const buf = ctx.createBuffer(1, pcm.length, 48_000);
    buf.copyToChannel(new Float32Array(pcm), 0);
    this.bufferCache.set(pcm, buf);
    return buf;
  }

  stopAll(): void {
    for (const s of this.activeSources) {
      try { s.stop(); } catch { /* ignore */ }
      try { s.disconnect(); } catch { /* ignore */ }
    }
    for (const n of this.activeNodes) {
      try { n.disconnect(); } catch { /* ignore */ }
    }
    this.activeSources = [];
    this.activeNodes = [];
  }

  private scheduleClip(ctx: AudioContext, spec: AudioClipRenderSpec, pcm: Float32Array, playheadSec: number, shuttleAbs: number): void {
    const clipEnd = spec.startSec + spec.durationSec;
    if (clipEnd <= playheadSec) return;

    const whenOffset = Math.max(0, spec.startSec - playheadSec) / shuttleAbs;
    const alreadyInSec = Math.max(0, playheadSec - spec.startSec);
    const offsetSec = spec.sourceInSec + alreadyInSec * spec.rate;
    const remSec = Math.max(0.01, (spec.durationSec - alreadyInSec) * spec.rate);
    const buf = this.getAudioBuffer(ctx, pcm);
    if (offsetSec >= buf.duration) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const voiceMul = spec.voiceEffect === 'chipmunk' ? 1.4 : spec.voiceEffect === 'deep' ? 0.76 : 1;
    src.playbackRate.value = Math.max(0.25, Math.min(4, spec.rate * shuttleAbs * voiceMul));

    const gainNode = ctx.createGain();
    gainNode.gain.value = Math.max(0, Math.min(2, spec.volume));

    let head: AudioNode = src;
    if (spec.voiceCleanup) {
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 80;
      head.connect(hp);
      head = hp;
      this.activeNodes.push(hp);
    }
    if (spec.voiceEffect === 'telephone') {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 2.0;
      head.connect(bp);
      head = bp;
      this.activeNodes.push(bp);
    }
    head.connect(gainNode);
    gainNode.connect(ctx.destination);
    if (this.analyserL && this.analyserR) {
      gainNode.connect(this.analyserL);
      gainNode.connect(this.analyserR);
    }

    src.start(ctx.currentTime + whenOffset, offsetSec, Math.min(remSec, buf.duration - offsetSec));
    this.activeSources.push(src);
    this.activeNodes.push(gainNode);
  }

  sync(doc: ExcatDocument, playheadSec: number, playing: boolean, shuttleRate: number, pcmMap: Map<string, Float32Array>): void {
    if (!playing || shuttleRate <= 0) {
      if (this.wasPlaying) this.stopAll();
      this.wasPlaying = false;
      this.lastPlayheadSec = playheadSec;
      return;
    }

    const specs = collectAudioClipSpecs(doc);
    const sig = `${doc.activeSequenceId}:${specs.map((s) => `${s.clipId}@${s.startSec}:${s.volume}:${s.voiceEffect}`).join('|')}`;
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
