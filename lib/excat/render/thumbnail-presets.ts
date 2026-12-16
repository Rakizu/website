// SPDX-License-Identifier: MIT

import { applyColorEffectsToRgba } from '../effects/index';
import type { TextStylePresetItem } from '../text/caption-presets';
import { renderShapeCanvas2D, type FunctionalOverlayShape } from '../text/shape-renderer';
import { renderDeterministicSpectrumBars } from '../text/stickers/sticker-motion';
import { renderStyledTitleCanvas2D } from '../text/title-layout';
import { getReferenceScenes, THUMB_H, THUMB_W } from './thumbnail-scenes';

const PRESET_THUMB_LRU = new Map<string, string>();
const MAX_PRESET_LRU = 160;

function memoPreset(key: string, paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w = THUMB_W, h = THUMB_H): string {
  const hit = PRESET_THUMB_LRU.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return '';
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  if (!ctx) return '';
  paint(ctx, w, h);
  const url = cvs.toDataURL('image/webp', 0.85);
  if (PRESET_THUMB_LRU.size >= MAX_PRESET_LRU) {
    const oldest = PRESET_THUMB_LRU.keys().next().value;
    if (oldest) PRESET_THUMB_LRU.delete(oldest);
  }
  PRESET_THUMB_LRU.set(key, url);
  return url;
}

const SUBCAT_LUT_FALLBACK: Readonly<Record<string, { readonly r: number; readonly g: number; readonly b: number; readonly sat: number; readonly con: number }>> = {
  'camera-log': { r: 1.04, g: 1.01, b: 0.96, sat: 0.14, con: 0.22 },
  cinematic: { r: 1.1, g: 1.0, b: 0.9, sat: 0.18, con: 0.2 },
  film: { r: 1.12, g: 1.03, b: 0.86, sat: 0.12, con: 0.1 },
  vintage: { r: 1.08, g: 1.02, b: 0.84, sat: -0.25, con: -0.05 },
  cool: { r: 0.9, g: 1.02, b: 1.14, sat: 0.1, con: 0.16 },
};

/** Renders genuine 17^3 LUT grade preview onto Scene A with left 24% Original split strip. */
export function renderLutBase64ThumbnailDataUrl(cacheKey: string, lutBase64: string): string {
  return memoPreset(`lut:${cacheKey}`, (ctx) => {
    const scenes = getReferenceScenes();
    const out = new Uint8ClampedArray(scenes.bufA);
    applyColorEffectsToRgba(out, THUMB_W, THUMB_H, [{ instanceId: 'lut', effectId: 'lut:cube17', category: 'lut', params: { lutBase64, strength: 1 } }]);
    const splitX = Math.round(THUMB_W * 0.24);
    for (let y = 0; y < THUMB_H; y += 1) {
      for (let x = 0; x < splitX; x += 1) {
        const i = (y * THUMB_W + x) * 4;
        if (x === splitX - 1) { out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; }
        else { out[i] = scenes.bufA[i]; out[i + 1] = scenes.bufA[i + 1]; out[i + 2] = scenes.bufA[i + 2]; }
      }
    }
    const img = ctx.createImageData(THUMB_W, THUMB_H);
    img.data.set(out);
    ctx.putImageData(img, 0, 0);
  });
}

/** Zero-download preview for uncached .cube files based on LUT subcategory palette. */
export function renderSubcategoryLutPreviewDataUrl(subcategory: string): string {
  const key = subcategory.toLowerCase();
  const prof = Object.entries(SUBCAT_LUT_FALLBACK).find(([k]) => key.includes(k))?.[1] ?? { r: 1.08, g: 1.01, b: 0.94, sat: 0.15, con: 0.15 };
  return memoPreset(`lut_sub:${key}`, (ctx) => {
    const scenes = getReferenceScenes();
    const out = new Uint8ClampedArray(scenes.bufA);
    const splitX = Math.round(THUMB_W * 0.24);
    for (let y = 0; y < THUMB_H; y += 1) {
      for (let x = splitX; x < THUMB_W; x += 1) {
        const i = (y * THUMB_W + x) * 4;
        if (x === splitX) { out[i] = 255; out[i + 1] = 255; out[i + 2] = 255; continue; }
        const lum = 0.299 * out[i] + 0.587 * out[i + 1] + 0.114 * out[i + 2];
        const tone = (v: number, m: number) => Math.max(0, Math.min(255, Math.round(((lum + (v * m - lum) * (1 + prof.sat)) - 127.5) * (1 + prof.con) + 127.5)));
        out[i] = tone(out[i], prof.r); out[i + 1] = tone(out[i + 1], prof.g); out[i + 2] = tone(out[i + 2], prof.b);
      }
    }
    const img = ctx.createImageData(THUMB_W, THUMB_H);
    img.data.set(out);
    ctx.putImageData(img, 0, 0);
  });
}

export function renderTitlePresetDataUrl(preset: TextStylePresetItem): string {
  return memoPreset(`title:${preset.id}`, (ctx, w, h) => {
    ctx.fillStyle = '#12131A';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    renderStyledTitleCanvas2D(ctx, {
      text: preset.sampleText.slice(0, 14), font: preset.patch.font ?? 'Inter',
      color: preset.patch.color ?? '#FFFFFF', align: 'center', wordStyles: [], ...preset.patch, size: 0.21,
    }, w, h, false, 1);
    ctx.restore();
  }, 140, 56);
}

export function renderShapePresetDataUrl(shape: FunctionalOverlayShape): string {
  return memoPreset(`shape:${shape.id}`, (ctx, w, h) => {
    ctx.fillStyle = '#111218';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    if (shape.id === 'stk:audio-spectrum') {
      const bins = Float32Array.from({ length: 14 }, (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 0.55 + 0.4)));
      renderDeterministicSpectrumBars(ctx, bins, w * 0.78, h * 0.58, shape.spec.stroke);
    } else {
      renderShapeCanvas2D(ctx, { ...shape.spec, widthFrac: 0.72, heightFrac: 0.44 }, w, h);
    }
    ctx.restore();
  }, 120, 48);
}
