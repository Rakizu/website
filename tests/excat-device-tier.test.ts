// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  budgetFor,
  classifyTier,
  getTierBudget,
  setTierOverride,
} from '@/lib/excat/core/device-tier';

test('DeviceTier classifyTier & budget numbers for low-end target', () => {
  assert.equal(classifyTier({ memGb: 4, cores: 4, benchMs: 25, slowStorage: true }), 'low');
  assert.equal(classifyTier({ memGb: 4, cores: 8, benchMs: 4, slowStorage: false }), 'low');
  assert.equal(classifyTier({ memGb: 8, cores: 4, benchMs: 22, slowStorage: false }), 'low');
  assert.equal(classifyTier({ memGb: 8, cores: 8, benchMs: 5, slowStorage: true }), 'low');
  assert.equal(classifyTier({ memGb: 8, cores: 8, benchMs: 12, slowStorage: false }), 'mid');
  assert.equal(classifyTier({ memGb: 16, cores: 8, benchMs: 4, slowStorage: false }), 'high');

  const low = budgetFor('low', true);
  assert.equal(low.previewLongSidePlaying, 640);
  assert.equal(low.previewLongSidePaused, 1280);
  assert.equal(low.frameCacheBytes, 96 * 1024 * 1024);
  assert.equal(low.maxDecoderReaders, 2);
  assert.equal(low.backgroundJobs, 1);
  assert.equal(low.smartCache, false);
  assert.equal(low.maxModelBytes, 50 * 1024 * 1024);
  assert.equal(low.proxyKeyFrameSec, 0.5);
  assert.equal(low.opfsMaxBytes, 1024 * 1024 * 1024);
});

test('DeviceTier override precedence: URL > user > default', () => {
  setTierOverride('high');
  assert.equal(getTierBudget().tier, 'high');
  setTierOverride(null);
  assert.equal(getTierBudget().tier, 'low');

  const prevWin = (globalThis as { window?: unknown }).window;
  try {
    (globalThis as { window: unknown }).window = { location: { search: '?excatTier=low&excatSlowStorage=1' } };
    setTierOverride('high');
    const b = getTierBudget();
    assert.equal(b.tier, 'low');
    assert.equal(b.slowStorage, true);
    assert.equal(b.smartCache, false);
  } finally {
    setTierOverride(null);
    if (prevWin === undefined) delete (globalThis as { window?: unknown }).window;
    else (globalThis as { window: unknown }).window = prevWin;
  }
});
