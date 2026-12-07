// SPDX-License-Identifier: MIT

import type { FrameRate } from '../core/ticks';

export type ExportContainer = 'mp4' | 'mov' | 'webm';
export type ExportVideoCodec = 'avc' | 'hevc' | 'vp9' | 'av1';
export type ExportQualityPreset = 'draft' | 'standard' | 'high' | 'master';
export type ExportRateMode = 'vbr' | 'cbr';
export type ExportColorDepth = '8bit' | '10bit';
export type ExportHdrTransfer = 'sdr' | 'hlg' | 'pq';

export interface ExportVideoSpec {
  readonly container: ExportContainer;
  readonly codec: ExportVideoCodec;
  readonly width: number;
  readonly height: number;
  readonly fps: FrameRate;
  readonly quality: ExportQualityPreset;
  readonly rateMode: ExportRateMode;
  readonly bitrateMbps: number;
  readonly includeAudio: boolean;
  readonly transparentAlpha?: boolean;
  readonly colorDepth?: ExportColorDepth;
  readonly hdrTransfer?: ExportHdrTransfer;
}

export const RESOLUTION_PRESETS: readonly { readonly label: string; readonly longSide: number }[] = [
  { label: '480p SD', longSide: 854 },
  { label: '720p HD', longSide: 1280 },
  { label: '1080p FHD', longSide: 1920 },
  { label: '1440p 2K', longSide: 2560 },
  { label: '2160p 4K', longSide: 3840 },
];

export const EXPORT_FPS_OPTIONS: readonly { readonly label: string; readonly rate: FrameRate }[] = [
  { label: '23.976 fps', rate: { num: 24000, den: 1001 } },
  { label: '24 fps', rate: { num: 24, den: 1 } },
  { label: '25 fps', rate: { num: 25, den: 1 } },
  { label: '29.97 fps', rate: { num: 30000, den: 1001 } },
  { label: '30 fps', rate: { num: 30, den: 1 } },
  { label: '50 fps', rate: { num: 50, den: 1 } },
  { label: '60 fps', rate: { num: 60, den: 1 } },
];

export const CONTAINER_CODECS: Record<ExportContainer, readonly ExportVideoCodec[]> = {
  mp4: ['avc', 'hevc', 'av1'],
  mov: ['avc', 'hevc'],
  webm: ['vp9', 'av1'],
};

function makeEven(n: number): number {
  const r = Math.max(2, Math.round(n));
  return r % 2 === 0 ? r : r - 1;
}

export function resolveResolutionForAspect(
  presetLongSide: number,
  aspectW: number,
  aspectH: number
): { readonly width: number; readonly height: number } {
  const safeLong = Math.max(64, Math.round(presetLongSide));
  const aw = Math.max(1, aspectW);
  const ah = Math.max(1, aspectH);
  if (aw >= ah) {
    return { width: makeEven(safeLong), height: makeEven((safeLong * ah) / aw) };
  }
  return { width: makeEven((safeLong * aw) / ah), height: makeEven(safeLong) };
}

export function estimateVideoBitrateBps(spec: ExportVideoSpec): number {
  if (spec.rateMode === 'cbr') {
    return Math.round(Math.max(0.5, Math.min(80, spec.bitrateMbps)) * 1_000_000);
  }
  const qualityScale: Record<ExportQualityPreset, number> = {
    draft: 0.08,
    standard: 0.14,
    high: 0.22,
    master: 0.38,
  };
  const fpsVal = spec.fps.num / spec.fps.den;
  const bitsPerSec = spec.width * spec.height * fpsVal * qualityScale[spec.quality];
  return Math.max(500_000, Math.min(80_000_000, Math.round(bitsPerSec)));
}

export function estimateFileSizeBytes(durationSec: number, videoBps: number, audioBps = 192_000): number {
  return Math.max(0, Math.round((Math.max(0, durationSec) * (videoBps + audioBps)) / 8));
}

const WEBCODECS_STRINGS: Record<ExportVideoCodec, string> = {
  avc: 'avc1.4d002a',
  hevc: 'hvc1.1.6.L120.B0',
  vp9: 'vp09.00.41.08',
  av1: 'av01.0.08M.08',
};

export async function probeSupportedExportCodecs(
  width: number,
  height: number,
  fps: number
): Promise<Record<ExportVideoCodec, boolean>> {
  const out: Record<ExportVideoCodec, boolean> = { avc: false, hevc: false, vp9: false, av1: false };
  if (typeof VideoEncoder === 'undefined' || typeof VideoEncoder.isConfigSupported !== 'function') {
    return out;
  }

  for (const codec of ['avc', 'hevc', 'vp9', 'av1'] as const) {
    try {
      const res = await VideoEncoder.isConfigSupported({
        codec: WEBCODECS_STRINGS[codec],
        width: makeEven(width),
        height: makeEven(height),
        framerate: Math.max(1, fps),
      });
      out[codec] = Boolean(res.supported);
    } catch {
      out[codec] = false;
    }
  }
  return out;
}

export async function probeHdr10Support(width: number, height: number, fps: number): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoEncoder.isConfigSupported !== 'function') {
    return false;
  }
  try {
    const res = await VideoEncoder.isConfigSupported({
      codec: 'hvc1.2.4.L123.B0',
      width: makeEven(width),
      height: makeEven(height),
      framerate: Math.max(1, fps),
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}
