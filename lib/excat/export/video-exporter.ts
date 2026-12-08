// SPDX-License-Identifier: MIT

import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSource,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import { asLen, frameToTicks, ticksPerFrame, ticksToSeconds, type TickLen } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { TemporalEffectStateStore } from '../ai/temporal-state';
import { clearExportCheckpoint, writeExportCheckpoint } from '../host/export-checkpoint';
import type { ExcatStorageAdapter } from '../host/storage';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '../media/audio-graph';
import { computeAudioSpectrumBins, type AudioSpectrumCache } from '../media/audio-spectrum-cache';
import type { MediaFramePool } from '../media/frame-decoder';
import { ExcatCompositorBridge } from '../render/compositor-bridge';
import { planFrame, type PlannedLayer } from '../render/frame-planner';
import { sequenceNeedsAudioSpectrum } from '../render/layer-fx-overlay';
import { estimateVideoBitrateBps, type ExportVideoSpec } from './export-capabilities';

export interface ExportProgressEvent {
  readonly frame: number;
  readonly totalFrames: number;
  readonly percent: number;
  readonly stage: 'video' | 'audio' | 'mux';
}

export function computeSequenceDuration(doc: ExcatDocument, sequenceId?: string): TickLen {
  const seq = doc.sequences[sequenceId ?? doc.activeSequenceId];
  if (!seq) return asLen(0);
  let maxEnd = 0;
  for (const clip of Object.values(seq.clips)) {
    const end = clip.start + clip.length;
    if (end > maxEnd) maxEnd = end;
  }
  return asLen(Math.max(ticksPerFrame(seq.frame.rate), maxEnd));
}

function createExportCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  if (typeof document !== 'undefined') {
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    return el;
  }
  throw new Error('No Canvas surface available for video export in this environment');
}

function createOutputFormat(container: ExportVideoSpec['container']) {
  if (container === 'mov') return new MovOutputFormat();
  if (container === 'webm') return new WebMOutputFormat();
  return new Mp4OutputFormat();
}

export async function exportTimelineVideo(params: {
  readonly doc: ExcatDocument;
  readonly framePool: MediaFramePool;
  readonly spec: ExportVideoSpec;
  readonly sequenceId?: string;
  readonly storage?: ExcatStorageAdapter;
  readonly projectId?: string;
  readonly pcmByMediaId?: Readonly<Record<string, Float32Array>>;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ev: ExportProgressEvent) => void;
}): Promise<{ readonly blob: Blob; readonly mimeType: string; readonly width: number; readonly height: number; readonly totalFrames: number }> {
  const { doc, framePool, spec, sequenceId, storage, projectId, pcmByMediaId, signal, onProgress } = params;
  const durTicks = computeSequenceDuration(doc, sequenceId);
  const fpsVal = spec.fps.num / spec.fps.den;
  const durSec = Math.max(1 / fpsVal, ticksToSeconds(durTicks));
  const totalFrames = Math.max(1, Math.round(durSec * fpsVal));
  const frameDurSec = 1 / fpsVal;

  const canvas = createExportCanvas(spec.width, spec.height);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('Unable to acquire 2D context for export');
  const compositor = new ExcatCompositorBridge();
  await compositor.ensureInitialized();

  const target = new BufferTarget();
  const output = new Output({ format: createOutputFormat(spec.container), target });
  const hdrTag = spec.colorDepth === '10bit' && spec.hdrTransfer && spec.hdrTransfer !== 'sdr' ? spec.hdrTransfer : undefined;
  const videoSource = new CanvasSource(canvas, {
    codec: spec.codec,
    bitrate: estimateVideoBitrateBps(spec),
    keyFrameInterval: 2,
    ...(hdrTag ? { colorSpace: { transfer: hdrTag === 'pq' ? 'pq' : 'hlg', primaries: 'bt2020' } } : {}),
  } as ConstructorParameters<typeof CanvasSource>[1]);
  output.addVideoTrack(videoSource, { frameRate: fpsVal });

  let audioSource: AudioSampleSource | null = null;
  let audioPlanar: Float32Array | null = null;
  let spectrumCache: AudioSpectrumCache | undefined;
  const temporalStore = new TemporalEffectStateStore();
  if ((spec.includeAudio || sequenceNeedsAudioSpectrum(doc, sequenceId)) && pcmByMediaId) {
    const audioSpecs = collectAudioClipSpecs(doc, sequenceId);
    if (audioSpecs.length > 0) {
      const mixed = mixAudioBuffersOffline(audioSpecs, pcmByMediaId, durSec, 48_000);
      if (sequenceNeedsAudioSpectrum(doc, sequenceId)) {
        spectrumCache = computeAudioSpectrumBins(mixed.left, mixed.right, 48_000, fpsVal, 24);
      }
      if (spec.includeAudio && typeof AudioData !== 'undefined') {
        audioPlanar = new Float32Array(mixed.left.length * 2);
        audioPlanar.set(mixed.left, 0);
        audioPlanar.set(mixed.right, mixed.left.length);
        audioSource = new AudioSampleSource({ codec: spec.container === 'webm' ? 'opus' : 'aac', bitrate: 192_000 });
        output.addAudioTrack(audioSource);
      }
    }
  }

  await output.start();
  let lastPct = 0;
  try {
    for (let f = 0; f < totalFrames; f += 1) {
      if (signal?.aborted) throw new Error('Export cancelled');
      const at = frameToTicks(f, spec.fps);
      const plan = { ...planFrame(doc, at, { sequenceId }), width: spec.width, height: spec.height };
      const frameMap = new Map<string, CanvasImageSource>();
      for (const layer of plan.layers) {
        if (layer.kind === 'media' && layer.mediaId) {
          const clip = doc.sequences[sequenceId ?? doc.activeSequenceId]?.clips[layer.clipId];
          const tSec = ticksToSeconds(layer.sourceTime);
          const img = await framePool.getFrame(layer.mediaId, tSec, 'original', { reversed: Boolean(clip?.reversed) });
          if (img) frameMap.set(layer.clipId, img);
          framePool.prefetchAhead(layer.mediaId, [tSec + frameDurSec], 'original');
        }
      }
      compositor.render(ctx, plan, (layer: PlannedLayer) => frameMap.get(layer.clipId) ?? null, { temporalStore, frameIndex: f, spectrumCache });
      await videoSource.add(f * frameDurSec, frameDurSec);

      const pct = Math.max(lastPct, Math.min(92, Math.round(((f + 1) / totalFrames) * 92)));
      lastPct = pct;
      if (storage && projectId && ((f + 1) % 15 === 0 || f + 1 === totalFrames)) {
        void writeExportCheckpoint(storage, { projectId, specKey: `${spec.container}_${spec.width}x${spec.height}`, completedFrames: f + 1, totalFrames, updatedAt: new Date().toISOString() });
      }
      onProgress?.({ frame: f + 1, totalFrames, percent: pct, stage: 'video' });
    }

    if (audioSource && audioPlanar) {
      onProgress?.({ frame: totalFrames, totalFrames, percent: 95, stage: 'audio' });
      const sample = new AudioSample({ data: audioPlanar, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48_000, timestamp: 0 });
      await audioSource.add(sample);
      sample.close();
    }

    onProgress?.({ frame: totalFrames, totalFrames, percent: 98, stage: 'mux' });
    await output.finalize();
    compositor.dispose();
    if (storage && projectId) await clearExportCheckpoint(storage, projectId);
  } catch (err) {
    compositor.dispose();
    await output.cancel().catch(() => undefined);
    throw err;
  }

  if (!target.buffer) throw new Error('Exporter finalized with empty output buffer');
  const mimeType = await output.getMimeType().catch(() => `video/${spec.container}`);
  onProgress?.({ frame: totalFrames, totalFrames, percent: 100, stage: 'mux' });
  return { blob: new Blob([target.buffer], { type: mimeType }), mimeType, width: spec.width, height: spec.height, totalFrames };
}
