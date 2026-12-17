// SPDX-License-Identifier: MIT

import { readReverseCacheManifest, reverseFrameChunkPath, type ReverseClipCacheManifest } from '../host/reverse-cache';
import type { ExcatStorageAdapter } from '../host/storage';

interface RegisteredReverseEntry {
  readonly fingerprint?: string;
}

export async function tryReverseCachedFrame(
  reverseStorage: { readonly storage: ExcatStorageAdapter; readonly projectId: string } | null,
  manifests: Map<string, ReverseClipCacheManifest | null>,
  entry: RegisteredReverseEntry,
  mediaId: string,
  timeSec: number
): Promise<CanvasImageSource | null> {
  if (!reverseStorage || !entry.fingerprint || typeof createImageBitmap !== 'function') return null;
  const { storage, projectId } = reverseStorage;
  if (!manifests.has(mediaId)) {
    manifests.set(mediaId, await readReverseCacheManifest(storage, projectId, entry.fingerprint));
  }
  const manifest = manifests.get(mediaId);
  if (!manifest || manifest.fps <= 0) return null;
  const frameIdx = Math.max(0, Math.min(manifest.totalFrames - 1, Math.round(timeSec * manifest.fps)));
  const bytes = await storage.readBytes(reverseFrameChunkPath(projectId, entry.fingerprint, frameIdx));
  if (!bytes) return null;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return createImageBitmap(new Blob([copy], { type: 'image/webp' })).catch(() => null);
}

interface PendingScrubSlot {
  readonly timeSec: number;
  readonly task: () => Promise<CanvasImageSource | null>;
  readonly resolvers: ((img: CanvasImageSource | null) => void)[];
}

interface MediaScrubChannel {
  inFlight: boolean;
  pending: PendingScrubSlot | null;
  slowCount: number;
  notifiedSlow: boolean;
}

/** Single-flight latest-wins decode coalescer per mediaId for scrub responsiveness & slow Long-GOP detection. */
export class ScrubFrameCoalescer {
  private readonly channels = new Map<string, MediaScrubChannel>();
  private readonly slowThresholdMs: number;
  private readonly slowTriggerCount: number;

  constructor(opts?: { readonly slowThresholdMs?: number; readonly slowTriggerCount?: number }) {
    this.slowThresholdMs = Math.max(10, opts?.slowThresholdMs ?? 80);
    this.slowTriggerCount = Math.max(1, opts?.slowTriggerCount ?? 3);
  }

  private ensureChannel(mediaId: string): MediaScrubChannel {
    let ch = this.channels.get(mediaId);
    if (!ch) { ch = { inFlight: false, pending: null, slowCount: 0, notifiedSlow: false }; this.channels.set(mediaId, ch); }
    return ch;
  }

  request(
    mediaId: string,
    timeSec: number,
    task: () => Promise<CanvasImageSource | null>,
    onSlowMedia?: ((mediaId: string) => void) | null
  ): Promise<CanvasImageSource | null> {
    const ch = this.ensureChannel(mediaId);
    if (ch.inFlight) {
      if (ch.pending) { for (const r of ch.pending.resolvers) r(null); }
      return new Promise<CanvasImageSource | null>((resolve) => {
        ch.pending = { timeSec, task, resolvers: [resolve] };
      });
    }
    ch.inFlight = true;
    return this.execute(mediaId, ch, task, onSlowMedia);
  }

  private async execute(
    mediaId: string,
    ch: MediaScrubChannel,
    task: () => Promise<CanvasImageSource | null>,
    onSlowMedia?: ((mediaId: string) => void) | null
  ): Promise<CanvasImageSource | null> {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const result = await task().catch(() => null);
      const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
      if (elapsed > this.slowThresholdMs && !ch.notifiedSlow) {
        ch.slowCount += 1;
        if (ch.slowCount >= this.slowTriggerCount) { ch.notifiedSlow = true; onSlowMedia?.(mediaId); }
      }
      return result;
    } finally {
      const next = ch.pending;
      ch.pending = null;
      if (next) {
        void this.execute(mediaId, ch, next.task, onSlowMedia).then((img) => {
          for (const resolve of next.resolvers) resolve(img);
        });
      } else {
        ch.inFlight = false;
      }
    }
  }

  clear(): void {
    for (const ch of this.channels.values()) {
      if (ch.pending) { for (const r of ch.pending.resolvers) r(null); ch.pending = null; }
      ch.inFlight = false;
    }
    this.channels.clear();
  }
}
