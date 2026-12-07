// SPDX-License-Identifier: MIT

import { hashStringHex, writeAtomic, type ExcatStorageAdapter } from './storage';

export function reverseCacheIndexPath(projectId: string, fingerprint: string, recipeVersion = 1): string {
  return `projects/${projectId}/cache/reverse/v${recipeVersion}_${hashStringHex(fingerprint)}.json`;
}

export function reverseFrameChunkPath(projectId: string, fingerprint: string, frameIdx: number): string {
  return `projects/${projectId}/cache/reverse/${hashStringHex(fingerprint)}_f${frameIdx}.webp`;
}

export interface ReverseClipCacheManifest {
  readonly fingerprint: string;
  readonly fps: number;
  readonly totalFrames: number;
  readonly width: number;
  readonly height: number;
  readonly createdAt: string;
}

export function mapReversedFrameIndex(forwardTimeSec: number, durationSec: number, fps: number, totalFrames: number): number {
  if (totalFrames <= 1 || durationSec <= 0 || fps <= 0) return 0;
  const clamped = Math.max(0, Math.min(durationSec, forwardTimeSec));
  const revTime = Math.max(0, durationSec - clamped);
  return Math.max(0, Math.min(totalFrames - 1, Math.round(revTime * fps)));
}

export async function saveReverseCacheManifest(
  storage: ExcatStorageAdapter,
  projectId: string,
  manifest: ReverseClipCacheManifest
): Promise<void> {
  const bytes = new TextEncoder().encode(JSON.stringify(manifest));
  await writeAtomic(storage, reverseCacheIndexPath(projectId, manifest.fingerprint), bytes);
}

export async function readReverseCacheManifest(
  storage: ExcatStorageAdapter,
  projectId: string,
  fingerprint: string
): Promise<ReverseClipCacheManifest | null> {
  const raw = await storage.readBytes(reverseCacheIndexPath(projectId, fingerprint));
  if (!raw) return null;
  try {
    return JSON.parse(new TextDecoder().decode(raw)) as ReverseClipCacheManifest;
  } catch {
    return null;
  }
}
