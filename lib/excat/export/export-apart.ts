// SPDX-License-Identifier: MIT

import type { Tick } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { formatSrt, formatVtt, type SubtitleCue } from '../host/srt-codec';
import type { MediaFramePool } from '../media/frame-decoder';
import { ticksToSeconds } from '../core/ticks';
import { ExcatCompositorBridge } from '../render/compositor-bridge';
import { planFrame, type PlannedLayer } from '../render/frame-planner';
import { collectAllPlanMediaLayers } from '../render/plan-media-collector';

export function encodeStereoWav16(left: Float32Array, right: Float32Array, sampleRate = 48_000): Uint8Array {
  const numSamples = Math.min(left.length, right.length);
  const dataBytes = numSamples * 4;
  const out = new Uint8Array(44 + dataBytes);
  const view = new DataView(out.buffer);
  const writeTag = (offset: number, tag: string) => {
    for (let i = 0; i < 4; i += 1) out[offset + i] = tag.charCodeAt(i);
  };

  writeTag(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeTag(8, 'WAVE');
  writeTag(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  writeTag(36, 'data');
  view.setUint32(40, dataBytes, true);

  let ptr = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const lClamped = Math.max(-1, Math.min(1, left[i]));
    const rClamped = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(ptr, lClamped < 0 ? Math.round(lClamped * 32768) : Math.round(lClamped * 32767), true);
    view.setInt16(ptr + 2, rClamped < 0 ? Math.round(rClamped * 32768) : Math.round(rClamped * 32767), true);
    ptr += 4;
  }
  return out;
}

export function exportCaptionTrackSubtitle(
  doc: ExcatDocument,
  format: 'srt' | 'vtt',
  sequenceId?: string
): string {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return format === 'vtt' ? 'WEBVTT\n' : '';

  const captionClips = Object.values(seq.clips)
    .filter((c) => c.kind === 'caption' && c.title && c.title.text.trim().length > 0)
    .sort((a, b) => a.start - b.start);

  const cues: SubtitleCue[] = captionClips.map((c, idx) => ({
    index: idx + 1,
    start: c.start,
    end: (c.start + c.length) as Tick,
    text: c.title!.text,
  }));
  return format === 'vtt' ? formatVtt(cues) : formatSrt(cues);
}

export async function captureFrameStill(
  doc: ExcatDocument,
  framePool: MediaFramePool,
  at: Tick,
  format: 'image/png' | 'image/webp' = 'image/png',
  sequenceId?: string
): Promise<Blob | null> {
  const plan = planFrame(doc, at, { sequenceId });
  let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
  if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(plan.width, plan.height);
  else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = plan.width;
    canvas.height = plan.height;
  }
  if (!canvas) return null;

  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) return null;

  const sources = new Map<string, CanvasImageSource>();
  for (const layer of collectAllPlanMediaLayers(plan)) {
    if (layer.mediaId) {
      const img = await framePool.getFrame(layer.mediaId, ticksToSeconds(layer.sourceTime), 'original');
      if (img) sources.set(layer.clipId, img);
    }
  }
  const compositor = new ExcatCompositorBridge();
  try {
    await compositor.ensureInitialized();
    compositor.render(ctx, plan, (l: PlannedLayer) => sources.get(l.clipId) ?? null);
  } finally {
    compositor.dispose();
  }

  if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: format, quality: 0.92 });
  }
  if ('toBlob' in canvas && typeof canvas.toBlob === 'function') {
    return new Promise((resolve) => {
      canvas.toBlob((b) => resolve(b), format, 0.92);
    });
  }
  return null;
}
