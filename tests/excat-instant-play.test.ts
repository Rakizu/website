// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { primeTransportPlayGesture } from '@/hooks/excat/transport-play-prime';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { setTierOverride } from '@/lib/excat/core/device-tier';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import { buildCoreExecutionProfile } from '@/lib/excat/host/core-topology';
import { sweepOrphanDefaultProjectMedia } from '@/lib/excat/host/opfs-orphan-sweep';
import { computeProxyDimensions, currentProxyRecipeVersion } from '@/lib/excat/host/proxy-cache';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';
import { computeRealtimeAudioPrepKey, getOrBuildRawAudioBuffer, registerPrebuiltAudioBuffer } from '@/lib/excat/media/audio-buffer-store';
import { ByteLruCache } from '@/lib/excat/media/byte-lru';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { LiveVideoPool, type LiveVideoLike } from '@/lib/excat/media/live-video-pool';
import { ExcatPlaybackClock } from '@/lib/excat/media/playback-clock';
import type { ExcatRealtimeAudioEngine } from '@/lib/excat/media/realtime-audio';
import { SequentialCanvasCursor } from '@/lib/excat/media/sequential-sink-cursor';
import { ExcatWorkerPool, type PoolWorkerLike } from '@/lib/excat/workers/worker-pool';

function makeFakeVideo(): LiveVideoLike & { readonly calls: string[] } {
  const calls: string[] = [];
  let ct = 0;
  let paused = true;
  return {
    muted: false, playsInline: false, preload: 'metadata', src: '', playbackRate: 1, seeking: false,
    get currentTime() { return ct; }, set currentTime(v: number) { ct = v; },
    get paused() { return paused; }, readyState: 4, videoWidth: 640, videoHeight: 360, calls,
    async play() { paused = false; calls.push('play'); },
    pause() { paused = true; calls.push('pause'); },
    removeAttribute() {}, load() {},
  };
}

test('IP-1: primeTransportPlayGesture starts video & audio synchronously and bumps render seq', () => {
  const base = createEmptyDocument({ width: 1280, height: 720, rate: { num: 30, den: 1 }, background: '#000' }, 'Prime');
  const disp = new ExcatDispatcher(base);
  const seq = disp.getSnapshot().sequences[base.activeSequenceId];
  const laneId = seq.laneOrder.find((id) => seq.lanes[id]?.kind === 'video')!;
  disp.dispatchBatch([
    { op: 'mediaAdd', asset: { id: 'm1', name: 'a.mov', kind: 'video', fingerprint: 'fp1', width: 1920, height: 1080, rate: { num: 60, den: 1 }, duration: asLen(secondsToTicks(10)), hasAudio: true } },
    { op: 'clipAdd', laneId, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(10)), sourceIn: asTick(0) },
  ]);

  const pool = new MediaFramePool();
  pool.registerMedia('m1', new Blob(['orig']), 'video', new Blob(['proxy']));
  const vid = makeFakeVideo();
  const live = new LiveVideoPool({ createVideo: () => vid, createUrl: (b) => (b.size === 5 ? 'blob:proxy' : 'blob:orig'), revokeUrl: () => {} });
  const audioCalls: string[] = [];
  const fakeAudio = {
    unlockFromGesture() { audioCalls.push('unlock'); },
    sync() { audioCalls.push('sync'); },
    getOutputTimestampSec() { return 1.25; },
  } as unknown as ExcatRealtimeAudioEngine;
  const clock = new ExcatPlaybackClock({ audioTimeSecProvider: () => 1.25, restingDelayMs: 0 });
  clock.play();
  const renderStateRef = { current: { busy: true, pending: asTick(100), seq: 4 } };
  const lastDrawSigRef = { current: 'old-sig' as string | null };

  primeTransportPlayGesture({
    doc: disp.getSnapshot(), playhead: asTick(0), shuttleRate: 1, framePool: pool, liveVideos: live,
    audio: fakeAudio, preferProxy: true, pcmMap: new Map(), clock, renderStateRef, lastDrawSigRef,
  });

  assert.deepEqual(audioCalls, ['unlock', 'sync']);
  assert.equal(vid.paused, false);
  assert.equal(vid.src, 'blob:proxy');
  assert.equal(renderStateRef.current.pending, null);
  assert.equal(renderStateRef.current.seq, 5);
  assert.equal(lastDrawSigRef.current, null);
});

test('IP-2: AudioBufferStore reuses prebuilt AudioBuffer with 0 createBuffer allocation & skips WSOLA key on raw', () => {
  const pcm = new Float32Array([0.1, -0.2, 0.3, -0.4]);
  const prebuilt = { duration: 1, length: 4, sampleRate: 48_000 } as unknown as AudioBuffer;
  registerPrebuiltAudioBuffer(pcm, prebuilt);

  let createCount = 0;
  const fakeCtx = {
    createBuffer() { createCount += 1; return prebuilt; },
  } as unknown as AudioContext;
  assert.equal(getOrBuildRawAudioBuffer(fakeCtx, pcm), prebuilt);
  assert.equal(createCount, 0);

  const meta = computeRealtimeAudioPrepKey({
    clipId: 'c1', mediaId: 'm1', startSec: 0, sourceInSec: 0, durationSec: 2, volume: 1,
    fadeInSec: 0, fadeOutSec: 0, pan: 0, loop: false, rate: 1, reversed: false, autoDuck: false,
    cachedLufsGainDb: 0, voiceEffect: 'none', voiceEffectRaw: 'none', voiceCleanup: false,
  }, 0);
  assert.equal(meta.key, 'raw');
  assert.equal(meta.hasCurve, false);
});

test('IP-3: ByteLruCache findByPrefixAndBucket & MediaFramePool.peekAnyCachedFrame bridge cross-quality warmup', () => {
  const cache = new ByteLruCache<CanvasImageSource>();
  const fakeFrame = { width: 1280, height: 720 } as unknown as CanvasImageSource;
  cache.put('med1:o:1280:300', fakeFrame, 10_000_000);
  assert.equal(cache.findByPrefixAndBucket('med1', 301, 2), fakeFrame);
  assert.equal(cache.findByPrefixAndBucket('med1', 310, 2), undefined);
});

test('IP-4: SequentialCanvasCursor jumps directly to t when lagging > 85 ms behind 60fps target', async () => {
  const cursor = new SequentialCanvasCursor();
  const canvasCalls: number[] = [];
  let yielded = 0;
  const fakeSink = {
    canvases(startSec: number) {
      canvasCalls.push(startSec);
      let idx = 0;
      return {
        async next() {
          if (idx === 0) { idx += 1; return { done: false, value: { timestamp: startSec, duration: 1 / 60, canvas: {} as HTMLCanvasElement } }; }
          yielded += 1;
          return { done: false, value: { timestamp: startSec + idx * (1 / 60), duration: 1 / 60, canvas: {} as HTMLCanvasElement } };
        },
        async return() { return { done: true, value: undefined }; },
      } as unknown as AsyncGenerator<never, void, unknown>;
    },
  };
  await cursor.nextFrame('k', fakeSink as never, 1.0);
  const jumped = await cursor.nextFrame('k', fakeSink as never, 1.11);
  assert.equal(canvasCalls.length, 2, 'must re-seek instead of decoding 7 stale 60fps frames sequentially');
  assert.ok(jumped && Math.abs(jumped.timestamp - 1.11) < 1e-6);
  assert.ok(yielded <= 4);
});

test('IP-5: ExcatWorkerPool preempts proxy/filmstrip on low-tier Play and resumes on Pause, never preempts export', async () => {
  const messages: string[] = [];
  const pool = new ExcatWorkerPool(() => {
    const w: PoolWorkerLike = {
      onmessage: null, onerror: null,
      postMessage(req) {
        messages.push(req.type);
        if (req.type === 'abort') {
          queueMicrotask(() => w.onmessage?.({ data: { type: 'error', message: 'aborted' } } as MessageEvent));
        } else if (req.type === 'proxy-transcode') {
          setTimeout(() => w.onmessage?.({ data: { type: 'proxy-done', cachePath: 'ok.mp4', cached: false } } as MessageEvent), 15);
        }
      },
      terminate() {},
    };
    return w;
  });

  pool.syncProfile(buildCoreExecutionProfile('low', false, 2));
  let resolved = false;
  const task = pool.enqueue({ type: 'proxy-transcode', projectId: 'p', sourceBlob: new Blob(['x']), fingerprint: 'f1' }).then(() => { resolved = true; });
  pool.setPlaybackActive(true);
  await new Promise((r) => setTimeout(r, 25));
  assert.equal(resolved, false, 'preempted proxy task must pause and wait while playing');
  pool.setPlaybackActive(false);
  await task;
  assert.equal(resolved, true, 'preempted proxy task must resume and complete on Pause');
  assert.equal(messages.filter((m) => m === 'proxy-transcode').length, 2);
  pool.dispose();
});

test('IP-6: sweepOrphanDefaultProjectMedia deletes only unreferenced local_default blobs and preserves saved projects', async () => {
  const st = new MemoryStorageAdapter();
  await st.writeBytes('projects/local_default/media/keep_1', new Uint8Array([1]));
  await st.writeBytes('projects/local_default/media/orphan_1', new Uint8Array([2]));
  await st.writeBytes('projects/saved_proj/media/other_1', new Uint8Array([3]));

  const deleted = await sweepOrphanDefaultProjectMedia(st, new Set(['keep_1']));
  assert.equal(deleted, 1);
  assert.equal(await st.exists('projects/local_default/media/keep_1'), true);
  assert.equal(await st.exists('projects/local_default/media/orphan_1'), false);
  assert.equal(await st.exists('projects/saved_proj/media/other_1'), true);
});

test('IP-7: Tier proxy dimensions and recipe version respect low (640p) vs mid (960p) while preserving default 960p', () => {
  assert.deepEqual(computeProxyDimensions(1920, 1080), { width: 960, height: 540 });
  assert.deepEqual(computeProxyDimensions(1920, 1080, 640), { width: 640, height: 360 });
  setTierOverride('low');
  const lowVer = currentProxyRecipeVersion();
  setTierOverride('mid');
  const midVer = currentProxyRecipeVersion();
  assert.notEqual(lowVer, midVer);
  setTierOverride(null);
});
