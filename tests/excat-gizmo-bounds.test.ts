// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { asLen, asTick, secondsToTicks } from '@/lib/excat/core/ticks';
import type { ClipItem, MediaAsset } from '@/lib/excat/core/types';
import {
  computeClipGizmoBounds,
  computeCropPatch,
  computeRadialScale,
  isClipActiveAtPlayhead,
} from '@/lib/excat/render/gizmo-bounds';

function makeClip(overrides: Partial<ClipItem> = {}): ClipItem {
  return {
    id: 'clip_1',
    laneId: 'lane_v1',
    kind: 'media',
    mediaId: 'med_1',
    sourceIn: asTick(0),
    start: asTick(secondsToTicks(2)),
    length: asLen(secondsToTicks(5)),
    reversed: false,
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, flipX: false, flipY: false },
    crop: { left: 0, top: 0, right: 1, bottom: 1 },
    blend: 'normal',
    volume: 1,
    fadeIn: asLen(0),
    fadeOut: asLen(0),
    speed: { kind: 'constant', rate: 1 },
    effects: [],
    keyframes: {},
    title: null,
    linkGroup: null,
    disabled: false,
    ...overrides,
  };
}

function makeMedia(width: number, height: number): Pick<MediaAsset, 'width' | 'height'> {
  return { width, height };
}

test('computeClipGizmoBounds matches compositor 100%x100% fit for 16:9 media and aspect-accurate 9:16 portrait', () => {
  const clip = makeClip();
  const landscape = computeClipGizmoBounds(clip, 1920, 1080, makeMedia(1280, 720), clip.start);
  assert.ok(landscape);
  assert.equal(landscape.widthPct, 100);
  assert.equal(landscape.heightPct, 100);
  assert.equal(landscape.leftPct, 50);
  assert.equal(landscape.topPct, 50);

  const portrait = computeClipGizmoBounds(clip, 1920, 1080, makeMedia(1080, 1920), clip.start);
  assert.ok(portrait);
  assert.ok(Math.abs(portrait.widthPct - 31.640625) < 1e-4);
  assert.equal(portrait.heightPct, 100);
});

test('computeClipGizmoBounds reflects crop rect and playhead half-open bounds [start, start + length)', () => {
  const cropped = makeClip({ crop: { left: 0.25, top: 0, right: 0.75, bottom: 1 } });
  const bounds = computeClipGizmoBounds(cropped, 1920, 1080, makeMedia(1280, 720), cropped.start);
  assert.ok(bounds);
  assert.ok(Math.abs(bounds.widthPct - 50) < 1e-4);
  assert.equal(bounds.heightPct, 100);

  const beforeStart = asTick(cropped.start - 1);
  const atEnd = asTick(cropped.start + cropped.length);
  assert.equal(isClipActiveAtPlayhead(cropped, beforeStart), false);
  assert.equal(isClipActiveAtPlayhead(cropped, cropped.start), true);
  assert.equal(isClipActiveAtPlayhead(cropped, atEnd), false);
  assert.equal(computeClipGizmoBounds(cropped, 1920, 1080, makeMedia(1280, 720), beforeStart), null);
  assert.equal(computeClipGizmoBounds(cropped, 1920, 1080, makeMedia(1280, 720), atEnd), null);
});

test('computeRadialScale scales consistently outward/inward from center across all 4 corners and clamps [0.1, 4]', () => {
  const center = { x: 200, y: 150 };
  const corners = [
    { start: { x: 100, y: 100 }, out: { x: 0, y: 50 }, into: { x: 150, y: 125 } },
    { start: { x: 300, y: 100 }, out: { x: 400, y: 50 }, into: { x: 250, y: 125 } },
    { start: { x: 100, y: 200 }, out: { x: 0, y: 250 }, into: { x: 150, y: 175 } },
    { start: { x: 300, y: 200 }, out: { x: 400, y: 250 }, into: { x: 250, y: 175 } },
  ];
  for (const c of corners) {
    assert.ok(computeRadialScale(1, c.start, c.out, center) > 1.8);
    assert.ok(Math.abs(computeRadialScale(1, c.start, c.into, center) - 0.5) < 1e-3);
  }
  assert.equal(computeRadialScale(1, { x: 220, y: 150 }, { x: 200, y: 150 }, center), 0.2);
  assert.equal(computeRadialScale(2, { x: 215, y: 150 }, { x: 600, y: 150 }, center), 4);
});

test('computeCropPatch updates expected sides, rotates delta cleanly, and enforces MIN_CROP_SPAN & [0,1]', () => {
  const full = { left: 0, top: 0, right: 1, bottom: 1 };
  const fromLeft = computeCropPatch(full, 'w', 40, 0, 200, 100, 0);
  assert.equal(fromLeft.left, 0.2);
  assert.equal(fromLeft.right, 1);

  const fromRight = computeCropPatch(full, 'e', -50, 0, 200, 100, 0);
  assert.equal(fromRight.right, 0.75);

  const clamped = computeCropPatch({ left: 0.9, top: 0, right: 1, bottom: 1 }, 'w', 200, 0, 200, 100, 0);
  assert.ok(clamped.right - clamped.left >= 0.05);
  assert.ok(clamped.left >= 0 && clamped.right <= 1);

  // At +90 deg clockwise rotation, local +x points down (+dy); dragging -50 up pulls 'e' inward to 0.75.
  const rot = computeCropPatch(full, 'e', 0, -50, 200, 100, 90);
  assert.equal(rot.right, 0.75);
  // Dragging -50 left on 'n' (whose local -y points right) pulls 'n' inward to 0.5.
  const rotTop = computeCropPatch(full, 'n', -50, 0, 200, 100, 90);
  assert.equal(rotTop.top, 0.5);
});
