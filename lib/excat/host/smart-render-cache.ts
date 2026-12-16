// SPDX-License-Identifier: MIT

import { getTierBudget } from '../core/device-tier';
import type { ClipItem, Sequence } from '../core/types';
import { excatIoScheduler } from './io-scheduler';
import { evictOpfsCacheIfNeeded, recordOpfsCacheAccess } from './opfs-quota-lru';
import type { ExcatStorageAdapter } from './storage';

export type SmartSegmentStatus = 'uncached' | 'rendering' | 'cached';

const HEAVY_PREFIXES = ['body:', 'fx:tilt-shift', 'vfx:aura-glow', 'vfx:turbulent-displace', 'vfx:halo-blur'] as const;

export function isHeavyRenderClip(clip: ClipItem): boolean {
  return clip.effects.some((fx) => fx.enabled && HEAVY_PREFIXES.some((p) => fx.effectId.startsWith(p)));
}

/** Smart Background Pre-Render Cache Manager with idle scheduling & partial invalidation. */
export class SmartRenderCacheManager {
  private readonly statuses = new Map<string, SmartSegmentStatus>();
  private lastInteractMs = 0;

  markUserInteraction(nowMs = Date.now()): void {
    this.lastInteractMs = nowMs;
  }

  isIdle(nowMs = Date.now(), minIdleMs = 350): boolean {
    return nowMs - this.lastInteractMs >= minIdleMs;
  }

  segmentKey(clip: ClipItem): string {
    const fxSig = clip.effects.map((e) => `${e.effectId}:${e.enabled ? 1 : 0}`).join('|');
    return `${clip.id}_${clip.start}_${clip.length}_${fxSig}`;
  }

  getStatus(clip: ClipItem): SmartSegmentStatus | null {
    if (!isHeavyRenderClip(clip)) return null;
    return this.statuses.get(this.segmentKey(clip)) ?? 'uncached';
  }

  invalidateClip(clipId: string): void {
    for (const k of [...this.statuses.keys()]) {
      if (k.startsWith(`${clipId}_`)) this.statuses.delete(k);
    }
  }

  async cacheSegmentFrame(
    storage: ExcatStorageAdapter,
    projectId: string,
    clip: ClipItem,
    frameIdx: number,
    bytes: Uint8Array
  ): Promise<string> {
    const key = this.segmentKey(clip);
    this.statuses.set(key, 'rendering');
    const cachePath = `projects/${projectId}/cache/smart/${clip.id}_${frameIdx}.webp`;
    await storage.writeBytes(cachePath, bytes);
    await recordOpfsCacheAccess(storage, projectId, cachePath, bytes.byteLength);
    await evictOpfsCacheIfNeeded(storage, projectId);
    this.statuses.set(key, 'cached');
    return cachePath;
  }

  async runIdlePreRenderPass(
    seq: Sequence,
    renderClipFrame: (clip: ClipItem) => Promise<Uint8Array | null>,
    storage: ExcatStorageAdapter,
    projectId: string,
    nowMs = Date.now()
  ): Promise<number> {
    if (!getTierBudget().smartCache || !this.isIdle(nowMs) || excatIoScheduler.isPaused()) return 0;
    await excatIoScheduler.whenIdle();
    let cachedCount = 0;
    for (const clip of Object.values(seq.clips)) {
      if (!getTierBudget().smartCache || !this.isIdle(nowMs) || excatIoScheduler.isPaused()) break;
      if (!isHeavyRenderClip(clip)) continue;
      if (this.getStatus(clip) === 'cached') continue;
      const buf = await renderClipFrame(clip);
      if (buf && buf.byteLength > 0) {
        await this.cacheSegmentFrame(storage, projectId, clip, 0, buf);
        cachedCount += 1;
      }
    }
    return cachedCount;
  }
}
