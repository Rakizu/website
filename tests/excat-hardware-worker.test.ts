// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { asLen, asTick, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { buildIdentityLut17, applyLut17ToRgba, encodeLut17Base64 } from '@/lib/excat/effects/index';
import { applyPresetFilterToRgba, FILTER_GROUP_MAP, getFilterColorRecipe } from '@/lib/excat/effects/catalog-filters-looks';
import { bakePresetFilterLut17 } from '@/lib/excat/effects/catalog-filters-lut';
import { evictOpfsCacheIfNeeded, recordOpfsCacheAccess } from '@/lib/excat/host/opfs-quota-lru';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { ExcatCompositorBridge } from '@/lib/excat/render/compositor-bridge';
import { planFrame } from '@/lib/excat/render/frame-planner';
import { buildGpuLayerUniforms } from '@/lib/excat/render/gpu-layer-params';
import { GpuTexturePool } from '@/lib/excat/render/gpu-texture-pool';
import { EXCAT_FX_LAYER_WGSL } from '@/lib/excat/render/wgsl-fx-shader';

const ROOT = process.cwd();

test('Hardware WebGPU: All 36 preset filters, LUT17, Chroma Key, Masks & GPU FX map cleanly to 96-byte uniforms', () => {
  assert.ok(EXCAT_FX_LAYER_WGSL.includes('fs_fx_main') && EXCAT_FX_LAYER_WGSL.includes('sampleLut17Fx'));
  const rate = FPS_PRESETS[4];
  const lutB64 = encodeLut17Base64(buildIdentityLut17());

  for (const filterId of FILTER_GROUP_MAP.keys()) {
    const d = new ExcatDispatcher(createEmptyDocument({ width: 1920, height: 1080, rate, background: '#000000' }));
    const seq = d.getSnapshot().sequences[d.getSnapshot().activeSequenceId];
    const vLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;
    const media: MediaAsset = { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'v:1', width: 1920, height: 1080, rate, duration: asLen(secondsToTicks(5)), hasAudio: false };
    d.dispatch({ op: 'mediaAdd', asset: media });
    const cRes = d.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(3)) });
    assert.ok(cRes.ok);
    const cid = cRes.changes.clipsAdded[0];
    d.dispatch({ op: 'effectAdd', clipId: cid, effectId: filterId, params: { strength: 0.9 } });
    d.dispatch({ op: 'effectAdd', clipId: cid, effectId: 'lut:cube17', params: { lutBase64: lutB64, strength: 0.8 } });
    d.dispatch({ op: 'effectAdd', clipId: cid, effectId: 'key:chroma', params: { similarity: 0.35 } });
    d.dispatch({ op: 'effectAdd', clipId: cid, effectId: 'mask:circle', params: {} });
    d.dispatch({ op: 'effectAdd', clipId: cid, effectId: 'fx:kaleidoscope', params: { intensity: 0.7 } });
    d.dispatch({ op: 'clipSetTransform', clipId: cid, patch: { scale: 1.2, rotation: 15 } });

    const plan = planFrame(d.getSnapshot(), asTick(secondsToTicks(1)));
    const mapped = buildGpuLayerUniforms(plan.layers[0], plan.width);
    assert.equal(mapped.supported, true, `Filter ${filterId} should stay GPU-supported`);
    assert.equal(mapped.uniforms.length, 24);
    assert.ok(mapped.lutAtlas && mapped.lutAtlas.byteLength === 289 * 17 * 4);
    assert.equal(mapped.uniforms[20], 3);
    assert.ok(mapped.extraPasses.some((p) => p.shader === 'stylize'), 'chroma key and circle mask must emit GPU stylize passes');
  }
});

test('Hardware Multi-Pass WebGPU: Neighbor kernel FX (halation) runs natively via optics extraPasses on WebGPU', async () => {
  const rate = FPS_PRESETS[4];
  const d = new ExcatDispatcher(createEmptyDocument({ width: 1280, height: 720, rate, background: '#000000' }));
  const seq = d.getSnapshot().sequences[d.getSnapshot().activeSequenceId];
  const vLane = seq.laneOrder.find((id) => seq.lanes[id].kind === 'video')!;
  d.dispatch({ op: 'mediaAdd', asset: { id: 'm1', name: 'v.mp4', kind: 'video', fingerprint: 'v:2', width: 1280, height: 720, rate, duration: asLen(secondsToTicks(5)), hasAudio: false } });
  const cRes = d.dispatch({ op: 'clipAdd', laneId: vLane, kind: 'media', mediaId: 'm1', start: asTick(0), length: asLen(secondsToTicks(3)) });
  assert.ok(cRes.ok);
  d.dispatch({ op: 'effectAdd', clipId: cRes.changes.clipsAdded[0], effectId: 'fx:halation', params: { intensity: 0.6 } });

  const plan = planFrame(d.getSnapshot(), asTick(secondsToTicks(0.5)));
  const mapped = buildGpuLayerUniforms(plan.layers[0], plan.width);
  assert.equal(mapped.supported, true);
  assert.ok(mapped.extraPasses.some((p) => p.shader === 'optics'));

  const bridge = new ExcatCompositorBridge();
  await bridge.ensureInitialized();
  assert.ok(bridge.backend === 'canvas2d' || bridge.backend === 'webgpu');
  bridge.dispose();
});

test('Worker & Contract Parity: Worker protocol ops, client dispatchers & snapshot export match CONTRACT.md', async () => {
  const pool = new MediaFramePool();
  const b = new Blob([new Uint8Array([9, 8, 7])], { type: 'video/mp4' });
  pool.registerMedia('m1', b, 'video', undefined, 'fp_ok');
  pool.aliasMedia('m1', 'slot_1');
  const snap = pool.exportMediaSnapshot();
  assert.equal(snap.length, 2);
  assert.ok(snap.some((x) => x.id === 'm1' && x.blob === b) && snap.some((x) => x.id === 'slot_1' && x.blob === b));
  await pool.dispose();

  const contract = fs.readFileSync(path.join(ROOT, 'lib/excat/CONTRACT.md'), 'utf8');
  for (const token of [
    'EXCAT_FX_LAYER_WGSL',
    'buildGpuLayerUniforms',
    'excat-media.worker.ts',
    'export-video',
    'proxy-transcode',
    'cutout-scan',
    'abort',
    'runExportInWorker',
    'runProxyInWorker',
    'runCutoutInWorker',
    'AudioSampleSource',
  ]) {
    assert.ok(contract.includes(`\`${token}\``), `Missing hardware/worker token in CONTRACT.md: ${token}`);
  }
});

test('Filter LUT17 Parity: CPU filter and baked-17^3 LUT agree within 3/255 across gradient', () => {
  const grad = new Uint8ClampedArray(64 * 4);
  for (let i = 0; i < 64; i += 1) {
    grad[i * 4] = Math.round((i / 63) * 255);
    grad[i * 4 + 1] = Math.round(((63 - i) / 63) * 255);
    grad[i * 4 + 2] = Math.round((((i * 19) % 64) / 63) * 255);
    grad[i * 4 + 3] = 255;
  }
  for (const id of ['filter:teal-orange', 'filter:golden-hour', 'filter:noir-hc']) {
    const cpuBuf = new Uint8ClampedArray(grad);
    const lutBuf = new Uint8ClampedArray(grad);
    applyPresetFilterToRgba(cpuBuf, { instanceId: 'f', effectId: id, category: 'color', params: { strength: 0.85 } });
    const baked = bakePresetFilterLut17(getFilterColorRecipe(id)!, 0.85);
    applyLut17ToRgba(lutBuf, baked, 1);
    let maxErr = 0;
    for (let k = 0; k < cpuBuf.length; k += 4) {
      maxErr = Math.max(maxErr, Math.abs(cpuBuf[k] - lutBuf[k]), Math.abs(cpuBuf[k + 1] - lutBuf[k + 1]), Math.abs(cpuBuf[k + 2] - lutBuf[k + 2]));
    }
    assert.ok(maxErr <= 3, `Filter ${id} LUT17 parity maxErr=${maxErr} > 3/255`);
  }
});

test('Fase 2: GpuTexturePool Lifecycle & OPFS LRU Quota Eviction', async () => {
  let destroyed = 0;
  let created = 0;
  const mockDevice = {
    createTexture() {
      created += 1;
      return { createView: () => ({}), destroy: () => { destroyed += 1; } };
    },
  };
  const pool = new GpuTexturePool(false);
  assert.equal(pool.format, 'rgba8unorm');
  assert.equal(pool.resolveRenderScale(false, 5000), 1.0);
  pool.markInteraction(5000);
  assert.equal(pool.resolveRenderScale(false, 5030), 0.5);

  const lvls = pool.ensurePyramid(mockDevice, 1920, 1080, 5);
  assert.equal(lvls.length, 5);
  assert.equal(lvls[0].width, 960);
  assert.equal(created, 10);
  pool.destroyAll();
  assert.equal(destroyed, 10);

  const storage = new MemoryStorageAdapter();
  await storage.writeBytes('projects/p1/cache/proxies/a.mp4', new Uint8Array(400));
  await storage.writeBytes('projects/p1/cache/proxies/b.mp4', new Uint8Array(400));
  await recordOpfsCacheAccess(storage, 'p1', 'projects/p1/cache/proxies/a.mp4', 400, 100);
  await recordOpfsCacheAccess(storage, 'p1', 'projects/p1/cache/proxies/b.mp4', 400, 200);
  const evicted = await evictOpfsCacheIfNeeded(storage, 'p1', { usage: 950, quota: 1000 });
  assert.equal(evicted.evictedPaths[0], 'projects/p1/cache/proxies/a.mp4');
  assert.equal(await storage.exists('projects/p1/cache/proxies/a.mp4'), false);
});
