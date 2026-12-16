// SPDX-License-Identifier: MIT

import { getTierBudget } from '../core/device-tier';
import type { ExcatStorageAdapter } from './storage';

export interface OpfsCacheEntry {
  readonly path: string;
  readonly bytes: number;
  readonly lastAccessMs: number;
}

export interface OpfsLruIndex {
  readonly version: 1;
  readonly entries: readonly OpfsCacheEntry[];
}

export const OPFS_MAX_CACHE_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB hard ceiling
export const OPFS_MIN_FREE_RATIO = 0.15; // Keep at least 15% quota free

function indexPath(projectId: string): string {
  return `projects/${projectId}/cache/opfs-lru-index.json`;
}

export async function readOpfsLruIndex(storage: ExcatStorageAdapter, projectId: string): Promise<OpfsLruIndex> {
  const bytes = await storage.readBytes(indexPath(projectId));
  if (!bytes) return { version: 1, entries: [] };
  try {
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<OpfsLruIndex>;
    if (parsed.version === 1 && Array.isArray(parsed.entries)) {
      return { version: 1, entries: parsed.entries };
    }
  } catch { /* ignore corrupt LRU index */ }
  return { version: 1, entries: [] };
}

export async function recordOpfsCacheAccess(
  storage: ExcatStorageAdapter,
  projectId: string,
  cachePath: string,
  bytes: number,
  nowMs = Date.now()
): Promise<OpfsLruIndex> {
  const idx = await readOpfsLruIndex(storage, projectId);
  const filtered = idx.entries.filter((e) => e.path !== cachePath);
  const next: OpfsLruIndex = {
    version: 1,
    entries: [...filtered, { path: cachePath, bytes: Math.max(0, bytes), lastAccessMs: nowMs }],
  };
  await storage.writeBytes(indexPath(projectId), new TextEncoder().encode(JSON.stringify(next)));
  return next;
}

export async function evictOpfsCacheIfNeeded(
  storage: ExcatStorageAdapter,
  projectId: string,
  estimateOverride?: { readonly usage: number; readonly quota: number }
): Promise<{ readonly evictedPaths: readonly string[]; readonly remainingBytes: number }> {
  const idx = await readOpfsLruIndex(storage, projectId);
  let freeRatio = 1;
  if (estimateOverride && estimateOverride.quota > 0) {
    freeRatio = Math.max(0, (estimateOverride.quota - estimateOverride.usage) / estimateOverride.quota);
  } else if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    const est = await navigator.storage.estimate().catch(() => null);
    if (est?.quota && est.quota > 0 && est.usage !== undefined) {
      freeRatio = Math.max(0, (est.quota - est.usage) / est.quota);
    }
  }

  const maxCacheBytes = Math.min(OPFS_MAX_CACHE_BYTES, getTierBudget().opfsMaxBytes);
  let totalBytes = idx.entries.reduce((s, e) => s + e.bytes, 0);
  const sorted = [...idx.entries].sort((a, b) => a.lastAccessMs - b.lastAccessMs);
  const evictedPaths: string[] = [];

  while (sorted.length > 1 && (totalBytes > maxCacheBytes || freeRatio < OPFS_MIN_FREE_RATIO)) {
    const victim = sorted.shift();
    if (!victim) break;
    await storage.deletePath(victim.path).catch(() => undefined);
    totalBytes = Math.max(0, totalBytes - victim.bytes);
    evictedPaths.push(victim.path);
    if (estimateOverride && estimateOverride.quota > 0) {
      const reclaimedUsage = Math.max(0, estimateOverride.usage - evictedPaths.length * victim.bytes);
      freeRatio = Math.max(0, (estimateOverride.quota - reclaimedUsage) / estimateOverride.quota);
    } else if (totalBytes <= maxCacheBytes * 0.7) {
      freeRatio = OPFS_MIN_FREE_RATIO;
    }
  }

  if (evictedPaths.length > 0) {
    await storage.writeBytes(indexPath(projectId), new TextEncoder().encode(JSON.stringify({ version: 1, entries: sorted })));
  }
  return { evictedPaths, remainingBytes: totalBytes };
}
