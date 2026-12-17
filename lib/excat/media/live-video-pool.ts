// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';
import { excatHardwareChannel } from '../host/hardware-channel';
import { computePllPlaybackSync } from './video-pll-sync';

export interface LiveVideoLike {
  muted: boolean;
  playsInline: boolean;
  preload: string;
  src: string;
  playbackRate: number;
  currentTime: number;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly readyState: number;
  readonly videoWidth: number;
  readonly videoHeight: number;
  play(): Promise<void>;
  pause(): void;
  removeAttribute(name: string): void;
  load(): void;
  addEventListener?(type: string, fn: () => void): void;
  getVideoPlaybackQuality?(): { readonly totalVideoFrames: number; readonly droppedVideoFrames: number };
  requestVideoFrameCallback?(cb: (now: number, meta: { readonly presentedFrames: number }) => void): number;
  cancelVideoFrameCallback?(id: number): void;
}

export interface LiveVideoPoolOpts {
  readonly createVideo?: () => LiveVideoLike;
  readonly createUrl?: (blob: Blob) => string;
  readonly revokeUrl?: (url: string) => void;
}

interface MediaUrlEntry { readonly blob: Blob; readonly url: string; }
interface VideoSlot {
  readonly mediaId: string; readonly url: string; readonly el: LiveVideoLike;
  needsInitialSeek: boolean; lastSeekMs: number; lastPlayAttemptMs: number; failed: boolean;
  frameToken: number; rvfcId: number; released: boolean;
}

function armRvfc(slot: VideoSlot): void {
  if (slot.released || !slot.el.requestVideoFrameCallback) return;
  slot.rvfcId = slot.el.requestVideoFrameCallback((_now, meta) => {
    if (slot.released) return;
    slot.frameToken = meta.presentedFrames;
    armRvfc(slot);
  });
}

export class LiveVideoPool {
  private readonly createVideo: (() => LiveVideoLike) | null;
  private readonly createUrl: ((blob: Blob) => string) | null;
  private readonly revokeUrl: ((url: string) => void) | null;
  private readonly mediaUrls = new Map<string, MediaUrlEntry>();
  private readonly slots = new Map<string, VideoSlot>();

  constructor(opts?: LiveVideoPoolOpts) {
    this.createVideo = opts?.createVideo ?? (typeof document !== 'undefined' ? () => document.createElement('video') : null);
    this.createUrl = opts?.createUrl ?? (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? (b) => URL.createObjectURL(b) : null);
    this.revokeUrl = opts?.revokeUrl ?? (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function' ? (u) => URL.revokeObjectURL(u) : null);
  }

  private ensureMediaUrl(mediaId: string, blob: Blob): string | null {
    const prev = this.mediaUrls.get(mediaId);
    if (prev && prev.blob === blob) return prev.url;
    if (prev) this.revokeUrl?.(prev.url);
    if (!this.createUrl) return null;
    const url = this.createUrl(blob);
    this.mediaUrls.set(mediaId, { blob, url });
    return url;
  }

  private releaseSlot(slot: VideoSlot): void {
    slot.released = true;
    if (slot.rvfcId && slot.el.cancelVideoFrameCallback) { try { slot.el.cancelVideoFrameCallback(slot.rvfcId); } catch { /* ignore */ } slot.rvfcId = 0; }
    try { slot.el.pause(); } catch { /* ignore */ }
    try { slot.el.removeAttribute('src'); slot.el.load(); } catch { /* ignore */ }
  }

  private ensureSlot(clipId: string, mediaId: string, url: string): VideoSlot | null {
    const existing = this.slots.get(clipId);
    if (existing && existing.mediaId === mediaId && existing.url === url) { this.slots.delete(clipId); this.slots.set(clipId, existing); return existing; }
    if (existing) { this.releaseSlot(existing); this.slots.delete(clipId); }
    if (!this.createVideo) return null;

    const maxSlots = Math.max(1, getCoreExecutionProfile().maxLiveVideoSlots);
    while (this.slots.size >= maxSlots) {
      const oldestKey = this.slots.keys().next().value;
      if (!oldestKey) break;
      const old = this.slots.get(oldestKey); this.slots.delete(oldestKey);
      if (old) this.releaseSlot(old);
    }

    const el = this.createVideo();
    el.muted = true; el.playsInline = true; el.preload = 'auto';
    const slot: VideoSlot = { mediaId, url, el, needsInitialSeek: true, lastSeekMs: 0, lastPlayAttemptMs: 0, failed: false, frameToken: -1, rvfcId: 0, released: false };
    el.addEventListener?.('error', () => { slot.failed = true; });
    el.src = url; armRvfc(slot); this.slots.set(clipId, slot); return slot;
  }

  acquireLiveFrame(params: { readonly clipId: string; readonly mediaId: string; readonly blob: Blob; readonly targetSec: number; readonly rate: number; readonly nowMs?: number }): LiveVideoLike | null {
    if (params.rate < 0.25 || params.rate > 4) return null;
    const url = this.ensureMediaUrl(params.mediaId, params.blob);
    const slot = url ? this.ensureSlot(params.clipId, params.mediaId, url) : null;
    if (!slot || slot.failed) return null;

    const el = slot.el; const targetSec = Math.max(0, params.targetSec);
    const now = params.nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    if (el.paused) { slot.lastPlayAttemptMs = now; void el.play().catch(() => undefined); }

    const pll = computePllPlaybackSync(el.currentTime, targetSec, Math.max(0.25, Math.min(4, params.rate)), slot.lastPlayAttemptMs > 0 && now - slot.lastPlayAttemptMs < 220);
    if (Math.abs(el.playbackRate - pll.nextRate) > 0.015) el.playbackRate = pll.nextRate;
    if (slot.needsInitialSeek || pll.shouldHardSeek) {
      if (!el.seeking || now - slot.lastSeekMs >= 450) {
        if (Math.abs(el.currentTime - targetSec) > 0.015) el.currentTime = targetSec;
        slot.lastSeekMs = now; slot.needsInitialSeek = false;
      }
    }
    const q = el.getVideoPlaybackQuality?.();
    if (q) excatHardwareChannel.recordVideoQuality(q.totalVideoFrames, q.droppedVideoFrames, this.slots.size);
    if (el.readyState < 2 || el.videoWidth <= 0 || el.videoHeight <= 0) return null;
    if (el.seeking && Math.abs(el.currentTime - targetSec) >= 2.0) return null;
    return el;
  }

  hasPendingSlot(clipId: string, mediaId: string, nowMs?: number): boolean {
    const slot = this.slots.get(clipId);
    if (!slot || slot.failed || slot.mediaId !== mediaId) return false;
    const now = nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const refMs = Math.max(slot.lastPlayAttemptMs, slot.lastSeekMs);
    return refMs === 0 || now - refMs < 700;
  }

  prewarmAt(clipId: string, mediaId: string, blob: Blob, targetSec: number): void {
    const url = this.ensureMediaUrl(mediaId, blob);
    if (!url) return;
    const slot = this.ensureSlot(clipId, mediaId, url);
    if (!slot || slot.failed) return;
    const el = slot.el;
    if (!el.paused) return;
    const clamped = Math.max(0, targetSec);
    if (Math.abs(el.currentTime - clamped) > 0.06) {
      if (!el.seeking) { el.currentTime = clamped; slot.needsInitialSeek = false; }
      else slot.needsInitialSeek = true;
    } else {
      slot.needsInitialSeek = false;
    }
  }

  pruneToClips(validClipIds: ReadonlySet<string>): number {
    let pruned = 0;
    for (const [clipId, slot] of [...this.slots.entries()]) {
      if (validClipIds.has(clipId)) continue;
      this.releaseSlot(slot); this.slots.delete(clipId); pruned += 1;
    }
    if (pruned > 0) {
      const liveMedia = new Set([...this.slots.values()].map((s) => s.mediaId));
      for (const [mediaId, entry] of [...this.mediaUrls.entries()]) {
        if (!liveMedia.has(mediaId)) { this.revokeUrl?.(entry.url); this.mediaUrls.delete(mediaId); }
      }
    }
    return pruned;
  }

  pauseAll(): void {
    for (const slot of this.slots.values()) { try { if (!slot.el.paused) slot.el.pause(); } catch { /* ignore */ } slot.needsInitialSeek = false; }
  }
  getSlotCount(): number { return this.slots.size; }
  getFrameToken(clipId: string): number { const s = this.slots.get(clipId); return s && !s.released ? s.frameToken : -1; }
  dispose(): void {
    for (const slot of this.slots.values()) this.releaseSlot(slot);
    this.slots.clear();
    for (const entry of this.mediaUrls.values()) this.revokeUrl?.(entry.url);
    this.mediaUrls.clear();
  }
}
