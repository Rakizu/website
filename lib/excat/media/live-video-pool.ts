// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';
import { excatHardwareChannel } from '../host/hardware-channel';
import { applySlotPlaybackSync, computeSlotFrameToken, disposeHiddenVideoContainer, mountHiddenVideoElement, pickEvictionVictimKey, unmountHiddenVideoElement } from './live-video-dom';

export interface LiveVideoLike {
  muted: boolean; playsInline: boolean; preload: string; src: string; playbackRate: number; currentTime: number;
  readonly paused: boolean; readonly seeking: boolean; readonly readyState: number;
  readonly videoWidth: number; readonly videoHeight: number;
  play(): Promise<void>; pause(): void; removeAttribute(name: string): void; load(): void;
  addEventListener?(type: string, fn: () => void): void;
  getVideoPlaybackQuality?(): { readonly totalVideoFrames: number; readonly droppedVideoFrames: number };
  requestVideoFrameCallback?(cb: (now: number, meta: { readonly presentedFrames: number; readonly mediaTime?: number }) => void): number;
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
  needsInitialSeek: boolean; lastSeekMs: number; lastPlayAttemptMs: number; lastRateChangeMs: number;
  failed: boolean; frameToken: number; lastRvfcPerfMs: number; lastRvfcMediaSec: number; rvfcId: number; released: boolean;
}

function armRvfc(slot: VideoSlot): void {
  if (slot.released || !slot.el.requestVideoFrameCallback) return;
  slot.rvfcId = slot.el.requestVideoFrameCallback((_now, meta) => {
    if (slot.released) return;
    slot.frameToken = meta.presentedFrames;
    slot.lastRvfcPerfMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    slot.lastRvfcMediaSec = typeof meta.mediaTime === 'number' ? meta.mediaTime : slot.el.currentTime;
    armRvfc(slot);
  });
}

export class LiveVideoPool {
  private readonly createVideo: (() => LiveVideoLike) | null;
  private readonly createUrl: ((blob: Blob) => string) | null;
  private readonly revokeUrl: ((url: string) => void) | null;
  private readonly mediaUrls = new Map<string, MediaUrlEntry>();
  private readonly slots = new Map<string, VideoSlot>();
  private activeClipIds: ReadonlySet<string> = new Set();

  constructor(opts?: LiveVideoPoolOpts) {
    this.createVideo = opts?.createVideo ?? (typeof document !== 'undefined' ? () => document.createElement('video') : null);
    this.createUrl = opts?.createUrl ?? (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function' ? (b) => URL.createObjectURL(b) : null);
    this.revokeUrl = opts?.revokeUrl ?? (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function' ? (u) => URL.revokeObjectURL(u) : null);
  }

  setActiveClipIds(ids: ReadonlySet<string>): void { this.activeClipIds = ids; }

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
    unmountHiddenVideoElement(slot.el);
    try { slot.el.removeAttribute('src'); slot.el.load(); } catch { /* ignore */ }
  }

  private ensureSlot(clipId: string, mediaId: string, url: string, isPrewarm = false): VideoSlot | null {
    const existing = this.slots.get(clipId);
    if (existing && existing.mediaId === mediaId && existing.url === url) { this.slots.delete(clipId); this.slots.set(clipId, existing); return existing; }
    if (existing) { this.releaseSlot(existing); this.slots.delete(clipId); }
    if (!this.createVideo) return null;
    const maxSlots = Math.max(1, getCoreExecutionProfile().maxLiveVideoSlots);
    while (true) {
      const victim = pickEvictionVictimKey(this.slots, this.activeClipIds, maxSlots, isPrewarm);
      if (victim === 'BLOCK_PREWARM') return null;
      if (!victim) break;
      const old = this.slots.get(victim); this.slots.delete(victim);
      if (old) this.releaseSlot(old);
    }
    const el = this.createVideo();
    el.muted = true; el.playsInline = true; el.preload = 'auto';
    mountHiddenVideoElement(el);
    const slot: VideoSlot = { mediaId, url, el, needsInitialSeek: true, lastSeekMs: 0, lastPlayAttemptMs: 0, lastRateChangeMs: 0, failed: false, frameToken: -1, lastRvfcPerfMs: 0, lastRvfcMediaSec: 0, rvfcId: 0, released: false };
    el.addEventListener?.('error', () => { slot.failed = true; });
    el.src = url; armRvfc(slot); this.slots.set(clipId, slot); return slot;
  }

  acquireLiveFrame(params: { readonly clipId: string; readonly mediaId: string; readonly blob: Blob; readonly targetSec: number; readonly rate: number; readonly nowMs?: number }): LiveVideoLike | null {
    if (params.rate < 0.25 || params.rate > 4) return null;
    const url = this.ensureMediaUrl(params.mediaId, params.blob);
    const slot = url ? this.ensureSlot(params.clipId, params.mediaId, url, false) : null;
    if (!slot || slot.failed) return null;
    const now = params.nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const readyEl = applySlotPlaybackSync(slot, Math.max(0, params.targetSec), params.rate, now);
    const q = slot.el.getVideoPlaybackQuality?.();
    if (q) excatHardwareChannel.recordVideoQuality(q.totalVideoFrames, q.droppedVideoFrames, this.slots.size);
    return readyEl;
  }

  isSlotHealthy(clipId: string, mediaId: string): boolean { const s = this.slots.get(clipId); return Boolean(s && !s.failed && !s.released && s.mediaId === mediaId); }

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
    const slot = this.ensureSlot(clipId, mediaId, url, true);
    if (!slot || slot.failed || !slot.el.paused) return;
    const clamped = Math.max(0, targetSec);
    if (Math.abs(slot.el.currentTime - clamped) > 0.06) {
      if (!slot.el.seeking) { slot.el.currentTime = clamped; slot.needsInitialSeek = false; }
      else slot.needsInitialSeek = true;
    } else { slot.needsInitialSeek = false; }
  }

  rearmEvictedDecoders(): void { for (const s of this.slots.values()) if (s.el.readyState === 0) s.needsInitialSeek = true; }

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

  pauseAll(): void { for (const slot of this.slots.values()) { try { if (!slot.el.paused) slot.el.pause(); } catch { /* ignore */ } slot.needsInitialSeek = false; } }
  getSlotCount(): number { return this.slots.size; }
  getFrameToken(clipId: string, nowMs?: number): number {
    const s = this.slots.get(clipId);
    if (!s || s.released) return -1;
    return computeSlotFrameToken(s.frameToken, s.lastRvfcMediaSec, s.el.currentTime, s.lastRvfcPerfMs, nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  }
  dispose(): void {
    for (const slot of this.slots.values()) this.releaseSlot(slot);
    this.slots.clear();
    for (const entry of this.mediaUrls.values()) this.revokeUrl?.(entry.url);
    this.mediaUrls.clear();
    disposeHiddenVideoContainer();
  }
}
