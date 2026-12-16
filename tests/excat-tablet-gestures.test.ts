// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_TRANSFORM } from '@/lib/excat/core/types';
import {
  classifyViewportMode,
  computePinchZoomTimeline,
  computeTwoFingerTransform,
} from '@/lib/excat/core/touch-gesture-math';

test('Viewport Mode Classification: Distinguishes Desktop, Tablet Landscape & Tablet Portrait cleanly', () => {
  assert.equal(classifyViewportMode(1440, 900, false, 'auto'), 'desktop');
  assert.equal(classifyViewportMode(1366, 1024, true, 'auto'), 'tablet-landscape');
  assert.equal(classifyViewportMode(1180, 820, true, 'auto'), 'tablet-landscape');
  assert.equal(classifyViewportMode(820, 1180, true, 'auto'), 'tablet-portrait');
  assert.equal(classifyViewportMode(768, 1024, false, 'auto'), 'tablet-portrait');
  assert.equal(classifyViewportMode(1440, 900, false, 'tablet'), 'tablet-landscape');
  assert.equal(classifyViewportMode(820, 1180, true, 'desktop'), 'desktop');
});

test('Timeline Pinch-to-Zoom Math: Keeps anchor timestamp pinned under pinch midpoint and clamps zoom range', () => {
  const startPx = 64;
  const startScroll = 320;
  const midX = 160;
  const startSec = (startScroll + midX) / startPx;

  const zoomIn = computePinchZoomTimeline(startPx, startScroll, 100, 200, midX);
  assert.equal(zoomIn.nextPxPerSec, 128);
  const newSecIn = (zoomIn.nextScrollLeft + midX) / zoomIn.nextPxPerSec;
  assert.ok(Math.abs(newSecIn - startSec) < 0.05, `Expected anchor ${startSec}s, got ${newSecIn}s`);

  const clampMax = computePinchZoomTimeline(200, 0, 50, 300, 100);
  assert.equal(clampMax.nextPxPerSec, 240);

  const clampMin = computePinchZoomTimeline(24, 0, 200, 20, 100);
  assert.equal(clampMin.nextPxPerSec, 16);
});

test('Monitor 2-Finger Pinch-Scale, Twist-Rotate & Magnetic Snap Math', () => {
  const box = { width: 800, height: 450 };
  const p1Start = { x: 300, y: 225 };
  const p2Start = { x: 500, y: 225 };
  const p1Cur = { x: 200, y: 225 };
  const p2Cur = { x: 600, y: 225 };

  const scaled = computeTwoFingerTransform(DEFAULT_TRANSFORM, p1Start, p2Start, p1Cur, p2Cur, box);
  assert.equal(scaled.patch.scale, 2);
  assert.equal(scaled.patch.rotation, 0);
  assert.equal(scaled.snappedAngle, true);

  // Rotate ~91 degrees -> snaps magnetically to 90 deg
  const p1Rot = { x: 400, y: 125 };
  const p2Rot = { x: 398, y: 325 };
  const rotated = computeTwoFingerTransform(DEFAULT_TRANSFORM, p1Start, p2Start, p1Rot, p2Rot, box);
  assert.equal(rotated.patch.rotation, 90);
  assert.equal(rotated.snappedAngle, true);
});
