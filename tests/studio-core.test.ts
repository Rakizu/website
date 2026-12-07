import assert from 'node:assert/strict';
import test from 'node:test';
import { CMS_MEDIA_DOMAINS } from '@/lib/cloudinary/naming';
import {
  buildCanonicalPreviewPath,
  getDomainStudioProfile,
  WRITER_MEDIA_DOMAINS,
} from '@/lib/studio/core/domain-profiles';
import { createInitialStudioState } from '@/lib/studio/core/presets';
import { analyzeAutoEnhance } from '@/lib/studio/passes/color-pass';
import {
  computeCropRectForAspect,
  computeOutputDimensions,
} from '@/lib/studio/passes/geometry-pass';
import { classifyFileHealth } from '@/lib/studio/io/webp-exporter';

test('all 11 canonical CMS domains resolve valid Studio WebP profiles', () => {
  for (const domain of CMS_MEDIA_DOMAINS) {
    const profile = getDomainStudioProfile(domain);
    assert.equal(profile.domain, domain);
    assert.ok(profile.maxEdgePx >= 1024 && profile.maxEdgePx <= 1920);
    assert.ok(profile.defaultWebpQuality >= 0.8 && profile.defaultWebpQuality <= 0.95);
    assert.ok(profile.label.length > 0);
  }

  const logoProfile = getDomainStudioProfile('identitas', 'logo');
  assert.equal(logoProfile.defaultAspect, '1:1');
  assert.equal(logoProfile.recommendTransparent, true);
  assert.deepEqual([...WRITER_MEDIA_DOMAINS], ['artikel-cover', 'artikel-inline', 'artikel-avatar']);
});

test('canonical preview paths follow CMS Cloudinary contract and WebP default', () => {
  const guru = buildCanonicalPreviewPath({
    domain: 'guru',
    entitySlug: 'Ustadz Ahmad Fauzi',
  });
  assert.equal(guru.fullPath, 'smpit-tj/web/guru/guru-ustadz-ahmad-fauzi-a1b2c3d4.webp');

  const prestasi = buildCanonicalPreviewPath({
    domain: 'prestasi',
    entitySlug: 'Juara 1 Tahfidz',
    year: '2026',
  });
  assert.equal(prestasi.fullPath, 'smpit-tj/web/prestasi/2026/prestasi-juara-1-tahfidz-a1b2c3d4.webp');

  const logoPng = buildCanonicalPreviewPath({
    domain: 'identitas',
    entitySlug: 'logo',
    slot: 'logo',
    format: 'image/png',
  });
  assert.equal(logoPng.fullPath, 'smpit-tj/web/identitas/logo-a1b2c3d4.png');
});

test('analyzeAutoEnhance produces bounded finite gains on dark and warm-cast buffers', () => {
  const width = 8;
  const height = 8;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const px = i / 4;
    data[i] = 45 + (px % 20);
    data[i + 1] = 35 + (px % 16);
    data[i + 2] = 20 + (px % 10);
    data[i + 3] = 255;
  }

  const params = analyzeAutoEnhance({ data, width, height });
  assert.ok(Number.isFinite(params.lowLum) && Number.isFinite(params.highLum));
  assert.ok(params.highLum > params.lowLum);
  assert.ok(params.gainR >= 0.88 && params.gainR <= 1.14);
  assert.ok(params.gainG >= 0.88 && params.gainG <= 1.14);
  assert.ok(params.gainB >= 0.88 && params.gainB <= 1.14);
});

test('crop rect and output dimensions respect aspect ratio and max edge bounds', () => {
  const crop16x9 = computeCropRectForAspect('16:9', 1000, 1500);
  assert.ok(crop16x9.x >= 0 && crop16x9.y >= 0);
  assert.ok(crop16x9.w > 0 && crop16x9.w <= 1);
  assert.ok(crop16x9.h > 0 && crop16x9.h <= 1);

  const state = createInitialStudioState('3:4');
  state.framing.cropRect = computeCropRectForAspect('3:4', 3000, 2000);
  const out = computeOutputDimensions(3000, 2000, state.framing, 1080);
  assert.ok(Math.max(out.width, out.height) <= 1080);
  assert.ok(Math.abs(out.width / out.height - 3 / 4) < 0.02);
});

test('classifyFileHealth categorizes file sizes cleanly', () => {
  assert.equal(classifyFileHealth(220 * 1024), 'optimal');
  assert.equal(classifyFileHealth(900 * 1024), 'moderate');
  assert.equal(classifyFileHealth(2.4 * 1024 * 1024), 'heavy');
});
