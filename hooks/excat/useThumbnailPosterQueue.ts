// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState } from 'react';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { EffectDescriptor } from '@/lib/excat/effects/index';
import { excatIoScheduler, yieldToMain } from '@/lib/excat/host/io-scheduler';
import { getDefaultThumbProgress, renderDescriptorThumbnailToCtx, type CustomThumbPair } from '@/lib/excat/render/thumbnail-renderer';
import { extractImageUrlToThumbRgba, getReferenceScenes, THUMB_H, THUMB_W } from '@/lib/excat/render/thumbnail-scenes';
import type { MediaVisualCache } from './media-visual-cache';

const POSTER_LRU = new Map<string, string>();
const MAX_POSTER_LRU = 250;

interface QueueJob {
  readonly key: string;
  readonly desc: EffectDescriptor;
  readonly customPair?: CustomThumbPair | null;
  readonly resolve: (url: string) => void;
}

const pendingQueue: QueueJob[] = [];
const queuedKeys = new Set<string>();
let scheduled = false;
let flushing = false;
let scratchCanvas: HTMLCanvasElement | null = null;

function putPosterLru(key: string, url: string): void {
  const prev = POSTER_LRU.get(key);
  if (prev !== undefined) {
    if (prev !== url && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
    POSTER_LRU.delete(key);
  } else if (POSTER_LRU.size >= MAX_POSTER_LRU) {
    const oldest = POSTER_LRU.keys().next().value;
    if (oldest) {
      const oldUrl = POSTER_LRU.get(oldest);
      if (oldUrl?.startsWith('blob:')) URL.revokeObjectURL(oldUrl);
      POSTER_LRU.delete(oldest);
    }
  }
  POSTER_LRU.set(key, url);
}

function canvasToBlobUrl(canvas: HTMLCanvasElement): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof canvas.toBlob !== 'function') { resolve(null); return; }
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), 'image/webp', 0.82);
  });
}

async function flushPosterSlice(): Promise<void> {
  scheduled = false;
  if (typeof document === 'undefined' || pendingQueue.length === 0 || flushing) return;
  if (excatIoScheduler.isPaused()) { scheduleFlush(250); return; }
  flushing = true;
  try {
    if (!scratchCanvas) {
      scratchCanvas = document.createElement('canvas');
      scratchCanvas.width = THUMB_W;
      scratchCanvas.height = THUMB_H;
    }
    const ctx = scratchCanvas.getContext('2d');
    if (!ctx) return;

    let processed = 0;
    while (processed < 2 && pendingQueue.length > 0 && !excatIoScheduler.isPaused()) {
      const job = pendingQueue.shift();
      if (!job) break;
      queuedKeys.delete(job.key);
      const cached = POSTER_LRU.get(job.key);
      if (cached) { job.resolve(cached); continue; }
      ctx.clearRect(0, 0, THUMB_W, THUMB_H);
      renderDescriptorThumbnailToCtx(ctx, job.desc, getDefaultThumbProgress(job.desc), job.customPair);
      const url = await canvasToBlobUrl(scratchCanvas);
      if (url) { putPosterLru(job.key, url); job.resolve(url); }
      processed += 1;
      if (pendingQueue.length > 0 && processed < 2) await yieldToMain();
    }
  } finally {
    flushing = false;
    if (pendingQueue.length > 0) scheduleFlush(excatIoScheduler.isPaused() ? 250 : 16);
  }
}

function scheduleFlush(delayMs = 16): void {
  if (scheduled || flushing || typeof window === 'undefined') return;
  scheduled = true;
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
  if (delayMs <= 16 && typeof w.requestIdleCallback === 'function') w.requestIdleCallback(() => { void flushPosterSlice(); }, { timeout: 60 });
  else window.setTimeout(() => { void flushPosterSlice(); }, delayMs);
}

export function useDescriptorPoster(
  desc: EffectDescriptor,
  visible: boolean,
  customKey = 'ref',
  customPair?: CustomThumbPair | null
): string | null {
  const key = `${desc.id}::${customKey}`;
  const immediateHit = POSTER_LRU.get(key) ?? null;
  const [baked, setBaked] = useState<{ key: string; url: string } | null>(null);

  useEffect(() => {
    if (immediateHit || !visible) return;
    let active = true;
    const job: QueueJob = { key, desc, customPair, resolve: (url) => { if (active) setBaked({ key, url }); } };
    if (!queuedKeys.has(key)) {
      queuedKeys.add(key);
      pendingQueue.push(job);
      scheduleFlush();
      return () => { active = false; };
    }
    const id = window.setTimeout(() => {
      const retryHit = POSTER_LRU.get(key);
      if (active && retryHit) setBaked({ key, url: retryHit });
    }, 90);
    return () => { active = false; window.clearTimeout(id); };
  }, [key, desc, visible, customPair, immediateHit]);

  return immediateHit ?? (baked?.key === key ? baked.url : null);
}

/** Hybrid Smart Pair: uses selected clip's real filmstrip (+ neighbor B for transitions) when cached, else Reference Scenes. */
export function useHybridThumbPair(
  doc: ExcatDocument,
  selectedClipId: string | null,
  visualCache?: MediaVisualCache
): { readonly customKey: string; readonly customPair: CustomThumbPair | null } {
  const seq = doc.sequences[doc.activeSequenceId];
  const sel = selectedClipId ? seq?.clips[selectedClipId] : null;
  const selUrl = sel?.mediaId ? visualCache?.filmstrips.get(sel.mediaId)?.[0] : undefined;
  const nextClip = sel && seq
    ? Object.values(seq.clips).filter((c) => !c.disabled && c.laneId === sel.laneId && c.kind === 'media' && c.start >= sel.start + sel.length - 1_000_000).sort((a, b) => a.start - b.start)[0]
    : undefined;
  const nextUrl = nextClip?.mediaId ? visualCache?.filmstrips.get(nextClip.mediaId)?.[0] : undefined;
  const [pair, setPair] = useState<{ key: string; data: CustomThumbPair } | null>(null);
  const targetKey = selUrl ? `${selUrl}::${nextUrl ?? 'refB'}` : '';

  useEffect(() => {
    if (!selUrl) return;
    let active = true;
    void Promise.all([extractImageUrlToThumbRgba(selUrl), nextUrl ? extractImageUrlToThumbRgba(nextUrl) : Promise.resolve(null)])
      .then(([bufA, bufB]) => {
        if (!active || !bufA) return;
        setPair({ key: targetKey, data: { bufA, bufB: bufB ?? getReferenceScenes().bufB } });
      });
    return () => { active = false; };
  }, [selUrl, nextUrl, targetKey]);

  return selUrl && pair?.key === targetKey ? { customKey: pair.key, customPair: pair.data } : { customKey: 'ref', customPair: null };
}
