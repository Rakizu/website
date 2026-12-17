// SPDX-License-Identifier: MIT

import type { LiveVideoLike } from './live-video-pool';
import { computePllPlaybackSync } from './video-pll-sync';

let hiddenContainer: HTMLDivElement | null = null;

function ensureHiddenVideoContainer(): HTMLDivElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  if (hiddenContainer && hiddenContainer.isConnected) return hiddenContainer;
  const div = document.createElement('div');
  div.setAttribute('aria-hidden', 'true');
  div.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0.001;pointer-events:none;overflow:hidden;';
  document.body.appendChild(div);
  hiddenContainer = div;
  return div;
}

export function mountHiddenVideoElement(el: LiveVideoLike): void {
  if (typeof document === 'undefined' || typeof HTMLVideoElement === 'undefined' || !(el instanceof HTMLVideoElement)) return;
  try {
    (el as HTMLVideoElement & { disableRemotePlayback?: boolean }).disableRemotePlayback = true;
    (el as HTMLVideoElement & { disablePictureInPicture?: boolean }).disablePictureInPicture = true;
  } catch { /* ignore unsupported video properties */ }
  const container = ensureHiddenVideoContainer();
  if (container && el.parentElement !== container) container.appendChild(el);
}

export function unmountHiddenVideoElement(el: LiveVideoLike): void {
  if (typeof document === 'undefined' || typeof HTMLVideoElement === 'undefined' || !(el instanceof HTMLVideoElement)) return;
  try { el.parentElement?.removeChild(el); } catch { /* ignore */ }
}

export function disposeHiddenVideoContainer(): void {
  if (!hiddenContainer) return;
  try { hiddenContainer.parentElement?.removeChild(hiddenContainer); } catch { /* ignore */ }
  hiddenContainer = null;
}

export function pickEvictionVictimKey<T extends { readonly el: LiveVideoLike }>(
  slots: ReadonlyMap<string, T>,
  activeClipIds: ReadonlySet<string>,
  maxSlots: number,
  isPrewarm: boolean
): string | null | 'BLOCK_PREWARM' {
  if (isPrewarm) {
    if (slots.size < maxSlots) return null;
    for (const [key, slot] of slots) if (!activeClipIds.has(key) && slot.el.paused) return key;
    return 'BLOCK_PREWARM';
  }
  const effectiveCap = Math.min(6, Math.max(maxSlots, activeClipIds.size));
  if (slots.size < effectiveCap) return null;
  for (const key of slots.keys()) if (!activeClipIds.has(key)) return key;
  return slots.size >= 6 ? (slots.keys().next().value ?? null) : null;
}

export function computeSlotFrameToken(frameToken: number, lastRvfcMediaSec: number, currentTime: number, lastRvfcPerfMs: number, nowMs: number): number {
  if (frameToken < 0) return -1;
  if (lastRvfcPerfMs > 0 && nowMs - lastRvfcPerfMs > 250 && Math.abs(currentTime - lastRvfcMediaSec) > 0.04) {
    return 1_000_000 + Math.round(currentTime * 120);
  }
  return frameToken;
}

export interface SyncSlotState {
  readonly el: LiveVideoLike;
  needsInitialSeek: boolean;
  lastSeekMs: number;
  lastPlayAttemptMs: number;
  lastRateChangeMs: number;
}

export function applySlotPlaybackSync(slot: SyncSlotState, targetSec: number, rate: number, now: number): LiveVideoLike | null {
  const el = slot.el;
  if (el.paused) { slot.lastPlayAttemptMs = now; void el.play().catch(() => undefined); }
  const warmRef = Math.max(slot.lastPlayAttemptMs, slot.lastSeekMs);
  const pll = computePllPlaybackSync(el.currentTime, targetSec, Math.max(0.25, Math.min(4, rate)), warmRef > 0 && now - warmRef < 650);
  if (Math.abs(el.playbackRate - pll.nextRate) > 0.025 && (slot.lastRateChangeMs === 0 || now - slot.lastRateChangeMs >= 350)) {
    el.playbackRate = pll.nextRate;
    slot.lastRateChangeMs = now;
  }
  if (slot.needsInitialSeek || pll.shouldHardSeek) {
    if (!el.seeking || now - slot.lastSeekMs >= 1800) {
      const seekTarget = slot.needsInitialSeek ? targetSec : targetSec + 0.04 * rate;
      if (Math.abs(el.currentTime - seekTarget) > 0.015) el.currentTime = seekTarget;
      slot.lastSeekMs = now;
      slot.needsInitialSeek = false;
    }
  }
  if (el.readyState < 2 || el.videoWidth <= 0 || el.videoHeight <= 0) return null;
  if (el.seeking && Math.abs(el.currentTime - targetSec) >= 2.0) return null;
  return el;
}
