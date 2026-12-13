// SPDX-License-Identifier: MIT

import { z } from 'zod';

export const MAX_PRESET_JSON_BYTES = 256 * 1024;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const finiteNum = z.number().finite();

const bezierCurveSchema = z.object({
  x1: finiteNum.min(0).max(1),
  y1: finiteNum.min(-2).max(3),
  x2: finiteNum.min(0).max(1),
  y2: finiteNum.min(-2).max(3),
}).strict();

const presetKeyframeSchema = z.object({
  timeSec: finiteNum.min(0).max(86_400),
  value: finiteNum.min(-10_000).max(10_000),
  easing: bezierCurveSchema,
}).strict();

const paramValSchema = z.union([
  finiteNum.min(-10_000).max(10_000),
  z.string().max(1024),
  z.boolean(),
  z.array(presetKeyframeSchema).max(512),
]);

const effectNodePresetSchema = z.object({
  id: z.string().min(1).max(96),
  type: z.string().min(1).max(96),
  enabled: z.boolean(),
  blendMode: z.enum(['normal', 'add', 'screen', 'multiply', 'overlay', 'soft-light', 'difference']),
  params: z.record(z.string().min(1).max(64), paramValSchema),
  audioLink: z.object({
    targetParam: z.string().min(1).max(64),
    minHz: finiteNum.min(10).max(20_000),
    maxHz: finiteNum.min(20).max(22_050),
    gain: finiteNum.min(-100).max(100),
  }).strict().optional(),
}).strict();

export const shareablePresetBundleSchema = z.object({
  version: z.literal(1),
  name: z.string().min(1).max(120),
  author: z.string().max(120).optional(),
  nodes: z.array(effectNodePresetSchema).min(1).max(64),
}).strict();

export type ShareableEffectPresetBundle = z.infer<typeof shareablePresetBundleSchema>;

function hasForbiddenKeys(rawText: string): boolean {
  for (const k of FORBIDDEN_KEYS) {
    if (rawText.includes(`"${k}"`)) return true;
  }
  return false;
}

export function exportShareablePresetJson(bundle: ShareableEffectPresetBundle): string {
  const parsed = shareablePresetBundleSchema.parse(bundle);
  const text = JSON.stringify(parsed, null, 2);
  if (new TextEncoder().encode(text).byteLength > MAX_PRESET_JSON_BYTES) {
    throw new Error('Preset JSON exceeds 256 KB size limit');
  }
  return text;
}

export function importShareablePresetJson(
  jsonText: string
): { readonly ok: true; readonly bundle: ShareableEffectPresetBundle } | { readonly ok: false; readonly error: string } {
  if (typeof jsonText !== 'string' || jsonText.trim().length === 0) {
    return { ok: false, error: 'Empty preset JSON payload' };
  }
  if (new TextEncoder().encode(jsonText).byteLength > MAX_PRESET_JSON_BYTES) {
    return { ok: false, error: 'Preset JSON exceeds 256 KB maximum limit' };
  }
  if (hasForbiddenKeys(jsonText)) {
    return { ok: false, error: 'Rejected unsafe prototype property in preset JSON' };
  }
  try {
    const raw: unknown = JSON.parse(jsonText);
    const parsed = shareablePresetBundleSchema.safeParse(raw);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
    }
    return { ok: true, bundle: parsed.data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid preset JSON' };
  }
}
