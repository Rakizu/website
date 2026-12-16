// SPDX-License-Identifier: MIT

import { z } from 'zod';
import { asLen, asTick } from './ticks';
import type { ExcatDocument } from './types';
import { validateDocument } from './validator';

const tickSchema = z.number().int().nonnegative().refine(Number.isSafeInteger).transform(asTick);
const lenSchema = z.number().int().nonnegative().refine(Number.isSafeInteger).transform(asLen);
const rateSchema = z.object({ num: z.number().int().positive(), den: z.number().int().positive() }).strict();

const mediaSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(['video', 'audio', 'image']),
  fingerprint: z.string().min(1),
  width: z.number().int().nonnegative(),
  height: z.number().int().nonnegative(),
  rate: rateSchema.nullable(),
  duration: lenSchema,
  hasAudio: z.boolean(),
  videoCodec: z.string().optional(),
});

const easeSchema = z.union([
  z.enum([
    'hold', 'linear', 'ease-in', 'ease-out', 'ease-in-out',
    'ease-in-out-sine', 'ease-in-out-expo', 'ease-in-out-quad', 'ease-out-quart', 'ease-in-out-back',
  ]),
  z.object({ bezier: z.tuple([z.number(), z.number(), z.number(), z.number()]) }),
]);

const stickerMotionSchema = z.object({
  animInSec: z.number().nonnegative(),
  animOutSec: z.number().nonnegative(),
  loopSpeed: z.number().positive(),
  trackTargetId: z.string().nullable(),
  followScale: z.boolean(),
  followRotation: z.boolean(),
});

const speedSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('constant'), rate: z.number().positive() }),
  z.object({ kind: z.literal('curve'), points: z.array(z.object({ at: z.number(), rate: z.number().positive() })) }),
]);

const titleSchema = z.object({
  text: z.string(),
  font: z.string().min(1),
  size: z.number().positive(),
  color: z.string().min(1),
  align: z.enum(['left', 'center', 'right']),
  wordStyles: z.array(z.object({
    from: z.number().int().nonnegative(),
    to: z.number().int().positive(),
    color: z.string().optional(),
    weight: z.number().optional(),
    scale: z.number().positive().optional(),
  })),
  weight: z.number().optional(),
  italic: z.boolean().optional(),
  letterSpacing: z.number().optional(),
  strokeColor: z.string().optional(),
  strokeWidth: z.number().nonnegative().optional(),
  shadowColor: z.string().optional(),
  shadowBlur: z.number().nonnegative().optional(),
  bgColor: z.string().optional(),
  bgEnabled: z.boolean().optional(),
});

const clipSchema = z.object({
  id: z.string().min(1),
  laneId: z.string().min(1),
  kind: z.enum(['media', 'title', 'shape', 'caption', 'transition', 'effect']),
  mediaId: z.string().nullable(),
  start: tickSchema,
  length: lenSchema,
  sourceIn: tickSchema,
  speed: speedSchema,
  reversed: z.boolean(),
  freezeFrame: z.boolean().optional(),
  disabled: z.boolean().optional(),
  audioMuted: z.boolean().optional(),
  transform: z.object({
    x: z.number(), y: z.number(), scale: z.number(), rotation: z.number(),
    opacity: z.number(), flipX: z.boolean(), flipY: z.boolean(),
  }),
  crop: z.object({ left: z.number(), top: z.number(), right: z.number(), bottom: z.number() }),
  blend: z.enum(['normal', 'screen', 'multiply', 'overlay', 'add', 'soft-light', 'difference']),
  volume: z.number().nonnegative(),
  pan: z.number().min(-1).max(1).optional(),
  loop: z.boolean().optional(),
  cachedLufsGainDb: z.number().nullable().optional(),
  targetClipId: z.string().nullable().optional(),
  stickerMotion: stickerMotionSchema.optional(),
  fadeIn: lenSchema,
  fadeOut: lenSchema,
  effects: z.array(z.object({ id: z.string().min(1), effectId: z.string().min(1), enabled: z.boolean(), params: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])) })),
  keyframes: z.record(z.string(), z.array(z.object({ at: z.number(), value: z.number(), ease: easeSchema }))),
  title: titleSchema.nullable(),
  linkGroup: z.string().nullable(),
});

const laneSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(['video', 'audio', 'title', 'sticker', 'caption', 'effect']),
  name: z.string(),
  muted: z.boolean(),
  hidden: z.boolean(),
  locked: z.boolean(),
});

const sequenceSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  frame: z.object({ width: z.number().int().positive(), height: z.number().int().positive(), rate: rateSchema, background: z.string() }),
  laneOrder: z.array(z.string().min(1)),
  lanes: z.record(z.string(), laneSchema),
  clips: z.record(z.string(), clipSchema),
  markers: z.array(z.object({ id: z.string().min(1), at: tickSchema, label: z.string(), kind: z.enum(['note', 'beat']) })),
  magnetic: z.boolean(),
  linkedAudio: z.boolean(),
});

const docSchema = z.object({
  schemaVersion: z.literal(1),
  nextId: z.number().int().positive(),
  activeSequenceId: z.string().min(1),
  sequenceOrder: z.array(z.string().min(1)),
  sequences: z.record(z.string(), sequenceSchema),
  media: z.record(z.string(), mediaSchema),
});

const KNOWN_TOP_KEYS = new Set(['schemaVersion', 'nextId', 'activeSequenceId', 'sequenceOrder', 'sequences', 'media']);

export function parseExcatProjectJson(
  text: string
): { readonly ok: true; readonly doc: ExcatDocument; readonly notes: readonly string[] } | { readonly ok: false; readonly error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Project JSON must be an object' };
  }

  const notes: string[] = [];
  for (const key of Object.keys(raw as Record<string, unknown>)) {
    if (!KNOWN_TOP_KEYS.has(key)) notes.push(`Ignored unknown field: ${key}`);
  }

  const parsed = docSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') };
  }
  const doc: ExcatDocument = parsed.data;
  const errors = validateDocument(doc);
  if (errors.length > 0) {
    return { ok: false, error: errors.join('; ') };
  }
  return { ok: true, doc, notes };
}

export function serializeExcatProject(doc: ExcatDocument): string {
  return JSON.stringify(doc, null, 2);
}
