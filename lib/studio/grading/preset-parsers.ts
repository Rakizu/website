import { z } from 'zod';
import type { CustomColorPreset, CustomColorRecipeData } from '@/lib/studio/core/types';
import { decodeLut17Base64, encodeLut17Base64, parseCubeLutTo17 } from './lut3d-parser';

function clamp(v: number, min: number, max: number): number {
  return Math.round(Math.max(min, Math.min(max, v)));
}

function cleanLabel(raw: string, fallback: string): string {
  const cleaned = raw.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || fallback).slice(0, 36);
}

const tintTupleSchema = z.tuple([
  z.number().min(-30).max(30),
  z.number().min(-30).max(30),
  z.number().min(-30).max(30),
]);

const recipeSchema = z.object({
  brightness: z.number().min(-40).max(40),
  shadows: z.number().min(-30).max(50),
  highlights: z.number().min(-50).max(30),
  contrast: z.number().min(-35).max(45),
  vibrance: z.number().min(-50).max(55),
  saturation: z.number().min(-100).max(60),
  warmth: z.number().min(-35).max(35),
  sharpness: z.number().min(0).max(50),
  matteBlacks: z.number().min(0).max(20).default(0),
  shadowTint: tintTupleSchema.default([0, 0, 0]),
  highlightTint: tintTupleSchema.default([0, 0, 0]),
  mono: z.boolean().optional(),
});

const jsonPresetEnvelopeSchema = z.object({
  format: z.literal('smpit-studio-preset'),
  version: z.literal(1),
  preset: z.object({
    label: z.string().min(1).max(48),
    kind: z.enum(['recipe', 'lut3d']),
    recipe: recipeSchema.optional(),
    lut17Base64: z.string().optional(),
  }),
});

function readXmpNumber(xml: string, key: string): number | null {
  const attrMatch = xml.match(new RegExp(`crs:${key}="([^"]+)"`, 'i'));
  if (attrMatch) {
    const n = Number(attrMatch[1]);
    return Number.isFinite(n) ? n : null;
  }
  const tagMatch = xml.match(new RegExp(`<crs:${key}>([^<]+)</crs:${key}>`, 'i'));
  if (tagMatch) {
    const n = Number(tagMatch[1].trim());
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function parseXmpLightroomPreset(xmlText: string, fileName: string): CustomColorPreset {
  if (!/crs:|x:xmpmeta|rdf:Description/i.test(xmlText)) {
    throw new Error('Berkas .xmp bukan preset Camera Raw / Lightroom yang valid.');
  }

  const titleMatch = xmlText.match(/<dc:title>[\s\S]*?<rdf:li[^>]*>([^<]+)<\/rdf:li>/i);
  const label = cleanLabel(titleMatch?.[1] || fileName, 'Preset Lightroom');

  const exposure = readXmpNumber(xmlText, 'Exposure2012') ?? 0;
  const contrast = readXmpNumber(xmlText, 'Contrast2012') ?? 0;
  const shadows = readXmpNumber(xmlText, 'Shadows2012') ?? 0;
  const highlights = readXmpNumber(xmlText, 'Highlights2012') ?? 0;
  const vibrance = readXmpNumber(xmlText, 'Vibrance') ?? 0;
  const saturation = readXmpNumber(xmlText, 'Saturation') ?? 0;
  const sharpness = readXmpNumber(xmlText, 'Sharpness') ?? 0;
  const blacks = readXmpNumber(xmlText, 'Blacks2012') ?? 0;
  const rawTemp = readXmpNumber(xmlText, 'Temperature') ?? readXmpNumber(xmlText, 'IncrementalTemperature') ?? 0;
  const warmthVal = rawTemp >= 1500 ? ((rawTemp - 5500) / 2500) * 28 : rawTemp * 0.45;
  const isGrayscale = /crs:ConvertToGrayscale="True"/i.test(xmlText) || saturation <= -95;

  const recipe: CustomColorRecipeData = {
    brightness: clamp(exposure * 20, -40, 40),
    shadows: clamp(shadows * 0.5, -30, 50),
    highlights: clamp(highlights * 0.5, -50, 30),
    contrast: clamp(contrast * 0.45, -35, 45),
    vibrance: clamp(vibrance * 0.55, -50, 55),
    saturation: isGrayscale ? -100 : clamp(saturation * 0.6, -100, 60),
    warmth: clamp(warmthVal, -35, 35),
    sharpness: clamp(sharpness * 0.35, 0, 50),
    matteBlacks: blacks > 0 ? clamp(blacks * 0.2, 0, 16) : 0,
    shadowTint: [0, 0, 0],
    highlightTint: [0, 0, 0],
    mono: isGrayscale || undefined,
  };

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    kind: 'recipe',
    sourceFormat: 'xmp',
    recipe,
    createdAt: new Date().toISOString(),
  };
}

export function parseJsonStudioPreset(jsonText: string, fileName: string): CustomColorPreset {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error('Berkas .json rusak atau bukan format JSON valid.');
  }

  const parsed = jsonPresetEnvelopeSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Struktur JSON bukan preset Studio Foto CMS yang dikenali.');
  }
  const { preset } = parsed.data;
  if (preset.kind === 'lut3d') {
    if (!preset.lut17Base64 || !decodeLut17Base64(preset.lut17Base64)) {
      throw new Error('Data 3D LUT di dalam file JSON rusak atau tidak lengkap.');
    }
  } else if (!preset.recipe) {
    throw new Error('Data resep warna tidak ditemukan di dalam file JSON.');
  }

  return {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel(preset.label || fileName, 'Preset JSON'),
    kind: preset.kind,
    sourceFormat: 'json',
    recipe: preset.recipe,
    lut17Base64: preset.lut17Base64,
    createdAt: new Date().toISOString(),
  };
}

export function parseImportedPresetFile(fileName: string, content: string): CustomColorPreset {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.cube')) {
    const parsed = parseCubeLutTo17(content, cleanLabel(fileName, '3D LUT'));
    return {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label: cleanLabel(parsed.title, cleanLabel(fileName, '3D LUT')),
      kind: 'lut3d',
      sourceFormat: 'cube',
      lut17Base64: encodeLut17Base64(parsed.lut17),
      createdAt: new Date().toISOString(),
    };
  }
  if (lower.endsWith('.xmp')) return parseXmpLightroomPreset(content, fileName);
  if (lower.endsWith('.json')) return parseJsonStudioPreset(content, fileName);
  throw new Error('Format belum didukung. Gunakan file .cube (3D LUT), .xmp (Lightroom), atau .json.');
}

export function buildStudioPresetJson(preset: CustomColorPreset): string {
  return JSON.stringify(
    {
      format: 'smpit-studio-preset',
      version: 1,
      preset: { label: preset.label, kind: preset.kind, recipe: preset.recipe, lut17Base64: preset.lut17Base64 },
    },
    null,
    2
  );
}
