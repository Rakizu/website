// SPDX-License-Identifier: MIT

import type { ProxyFrameSample } from '../ai/temporal-state';

export const THUMB_W = 120;
export const THUMB_H = 68;

export interface ReferenceSceneBundle {
  readonly bufA: Uint8ClampedArray;
  readonly bufB: Uint8ClampedArray;
  readonly chromaBuf: Uint8ClampedArray;
  readonly checkerBuf: Uint8ClampedArray;
  readonly subjectMask: Uint8Array;
  readonly trailHistory: readonly ProxyFrameSample[];
}

let cachedBundle: ReferenceSceneBundle | null = null;
const clipRgbaCache = new Map<string, Uint8ClampedArray>();

function setPx(buf: Uint8ClampedArray, x: number, y: number, r: number, g: number, b: number, a = 255): void {
  if (x < 0 || x >= THUMB_W || y < 0 || y >= THUMB_H) return;
  const i = (y * THUMB_W + x) * 4;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; buf[i + 3] = a;
}

function drawMicroGlyph(buf: Uint8ClampedArray, ox: number, oy: number, glyph: 'A' | 'B', rgb: readonly [number, number, number]): void {
  const rows = glyph === 'A'
    ? ['0110', '1001', '1111', '1001', '1001']
    : ['1110', '1001', '1110', '1001', '1110'];
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < 7; x += 1) setPx(buf, ox + x, oy + y, 11, 11, 16);
  }
  rows.forEach((row, ry) => {
    for (let rx = 0; rx < 4; rx += 1) {
      if (row[rx] === '1') setPx(buf, ox + 1 + rx, oy + 1 + ry, rgb[0], rgb[1], rgb[2]);
    }
  });
}

function isSubjectPixel(u: number, v: number): boolean {
  const head = Math.hypot((u - 0.36) * (THUMB_W / THUMB_H), v - 0.44) <= 0.145;
  const torso = v >= 0.56 && v <= 0.99 && Math.abs(u - 0.36) <= 0.14 + (v - 0.56) * 0.18;
  return head || torso;
}

/** Builds deterministic, pure-RGBA Scene A (warm sunset + silhouette) & Scene B (cyber city) once per session. */
export function getReferenceScenes(): ReferenceSceneBundle {
  if (cachedBundle) return cachedBundle;
  const len = THUMB_W * THUMB_H * 4;
  const bufA = new Uint8ClampedArray(len);
  const bufB = new Uint8ClampedArray(len);
  const chromaBuf = new Uint8ClampedArray(len);
  const checkerBuf = new Uint8ClampedArray(len);
  const subjectMask = new Uint8Array(THUMB_W * THUMB_H);

  for (let y = 0; y < THUMB_H; y += 1) {
    const v = y / (THUMB_H - 1);
    for (let x = 0; x < THUMB_W; x += 1) {
      const u = x / (THUMB_W - 1);
      // Scene A: Warm sunset + glowing sun + silhouette subject
      let rA = Math.round(45 + 195 * v);
      let gA = Math.round(35 + 125 * v * (1 - 0.35 * v));
      let bA = Math.round(98 + 45 * (1 - v) - 35 * v);
      const sunD = Math.hypot((u - 0.78) * 1.6, v - 0.28);
      if (sunD < 0.2) { rA = 255; gA = 236; bA = 176; }
      else if (sunD < 0.36) { const k = (0.36 - sunD) / 0.16; rA = Math.min(255, Math.round(rA + 95 * k)); gA = Math.min(255, Math.round(gA + 70 * k)); }
      if (v > 0.74) { rA = 28; gA = 24; bA = 38; }
      const sub = isSubjectPixel(u, v);
      subjectMask[y * THUMB_W + x] = sub ? 255 : 0;
      if (sub) { rA = 18; gA = 24; bA = 38; }
      setPx(bufA, x, y, rA, gA, bA);

      // Chroma screen test buffer
      if (sub) setPx(chromaBuf, x, y, 226, 178, 146);
      else setPx(chromaBuf, x, y, 0, 232, 36);

      // Scene B: Cool cyan-indigo skyline + diagonal laser accent
      let rB = Math.round(12 + 22 * (1 - v));
      let gB = Math.round(28 + 145 * Math.pow(v, 0.9) * (0.4 + 0.6 * u));
      let bB = Math.round(78 + 150 * (1 - Math.abs(v - 0.45)));
      const col = Math.floor(u * 10);
      const towerTop = 0.28 + ((col * 37) % 5) * 0.08;
      if (v > towerTop && (col % 2 === 0 || (Math.floor(v * 22) % 2 === 0 && (x % 4 === 1)))) {
        if (v > towerTop + 0.03 && (Math.floor(v * 20) % 3 === 0) && (x % 5 === 2)) {
          rB = 0; gB = 225; bB = 235;
        } else {
          rB = 14; gB = 22; bB = 46;
        }
      }
      if (Math.abs((u - 0.1) * 0.75 - (v - 0.2)) < 0.035) { rB = 0; gB = 235; bB = 245; }
      setPx(bufB, x, y, rB, gB, bB);

      const chk = ((x >> 3) + (y >> 3)) % 2 === 0 ? 52 : 28;
      setPx(checkerBuf, x, y, chk, chk, chk + 4);
    }
  }
  drawMicroGlyph(bufA, 4, 4, 'A', [251, 191, 36]);
  drawMicroGlyph(bufB, THUMB_W - 11, 4, 'B', [0, 212, 218]);

  const trailHistory: ProxyFrameSample[] = [-3, -2, -1, 0].map((shiftIdx) => {
    const maskAlpha = new Uint8Array(THUMB_W * THUMB_H);
    const shiftX = Math.round(shiftIdx * 4);
    for (let y = 0; y < THUMB_H; y += 1) {
      for (let x = 0; x < THUMB_W; x += 1) {
        const sx = x - shiftX;
        if (sx >= 0 && sx < THUMB_W) maskAlpha[y * THUMB_W + x] = subjectMask[y * THUMB_W + sx];
      }
    }
    return { frameIndex: shiftIdx + 3, width: THUMB_W, height: THUMB_H, maskAlpha, rgba: new Uint8ClampedArray(bufA) };
  });

  cachedBundle = { bufA, bufB, chromaBuf, checkerBuf, subjectMask, trailHistory };
  return cachedBundle;
}

export function extractImageUrlToThumbRgba(url: string): Promise<Uint8ClampedArray | null> {
  const hit = clipRgbaCache.get(url);
  if (hit) return Promise.resolve(hit);
  if (typeof Image === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const cvs = document.createElement('canvas');
        cvs.width = THUMB_W; cvs.height = THUMB_H;
        const ctx = cvs.getContext('2d');
        if (!ctx) { resolve(null); return; }
        ctx.drawImage(img, 0, 0, THUMB_W, THUMB_H);
        const data = ctx.getImageData(0, 0, THUMB_W, THUMB_H).data;
        if (clipRgbaCache.size >= 40) clipRgbaCache.clear();
        clipRgbaCache.set(url, data);
        resolve(data);
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
