// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { CONCAT_PERMISSIVE_MODELS, isModelAllowed } from '@/lib/excat/ai/concat-model-catalog';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { classifyMemoryPressure } from '@/lib/excat/core/memory-pressure';
import { ByteLruCache } from '@/lib/excat/media/byte-lru';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';

test('H1 Memory Budget: ByteLruCache strictly bounds total bytes and closes evicted ImageBitmaps', () => {
  const prevBmp = globalThis.ImageBitmap;
  let closed = 0;
  class FakeImageBitmap {
    readonly width: number;
    readonly height: number;
    constructor(w: number, h: number) { this.width = w; this.height = h; }
    close() { closed += 1; }
  }
  (globalThis as unknown as { ImageBitmap: unknown }).ImageBitmap = FakeImageBitmap;
  try {
    const cache = new ByteLruCache<CanvasImageSource>();
    const maxBytes = 10 * 1024 * 1024;
    for (let i = 0; i < 6; i += 1) {
      cache.put(`f:${i}`, new FakeImageBitmap(1280, 720) as unknown as CanvasImageSource, maxBytes);
    }
    assert.ok(cache.totalBytes <= maxBytes, `Expected <= ${maxBytes} bytes, got ${cache.totalBytes}`);
    assert.ok(closed >= 3, `Expected oldest ImageBitmap entries to close on eviction, closed=${closed}`);

    cache.trimTo(Math.floor(maxBytes * 0.4));
    assert.ok(cache.totalBytes <= Math.floor(maxBytes * 0.4), `trimTo failed: ${cache.totalBytes}`);
  } finally {
    (globalThis as unknown as { ImageBitmap: unknown }).ImageBitmap = prevBmp;
  }
});

test('H1 Memory Budget: MediaFramePool exposes cache stats & trimCache under low tier', async () => {
  setTierOverride('low');
  try {
    const pool = new MediaFramePool();
    const stats = pool.getCacheStats();
    assert.equal(stats.maxReaders, 2);
    assert.equal(stats.maxBytes, 96 * 1024 * 1024);
    pool.trimCache(0.5);
    await pool.dispose();
  } finally {
    setTierOverride(null);
  }
});

test('H1 Memory Budget: >50 MB AI models blocked on low tier and allowed on high tier', () => {
  const kokoro = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'kokoro-82m-v1')!;
  const whisper = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'whisper-tiny-ggml')!;
  const isnet = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'cutout-isnet')!;
  const bundledBeat = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'beat-this-small0')!;

  setTierOverride('low');
  try {
    assert.equal(isModelAllowed(kokoro).allowed, false);
    assert.equal(isModelAllowed(whisper).allowed, false);
    assert.equal(isModelAllowed(isnet).allowed, false);
    assert.equal(isModelAllowed(bundledBeat).allowed, true);
  } finally {
    setTierOverride('high');
    assert.equal(isModelAllowed(kokoro).allowed, true);
    assert.equal(isModelAllowed(whisper).allowed, true);
    setTierOverride(null);
  }
});

test('H1 Memory Budget: classifyMemoryPressure triggers warn at 0.70 and critical at 0.85', () => {
  assert.equal(classifyMemoryPressure(null), 'ok');
  assert.equal(classifyMemoryPressure(0.55), 'ok');
  assert.equal(classifyMemoryPressure(0.70), 'warn');
  assert.equal(classifyMemoryPressure(0.85), 'critical');
});
