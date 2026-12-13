// SPDX-License-Identifier: MIT

import { AudioSample, CanvasSource, Output } from 'mediabunny';
import { asLen, frameToTicks, ticksPerFrame, ticksToSeconds, type TickLen } from '../core/ticks';
import type { ExcatDocument } from '../core/types';
import { TemporalEffectStateStore } from '../ai/temporal-state';
import { clearExportCheckpoint, writeExportCheckpoint } from '../host/export-checkpoint';
import type { ExcatStorageAdapter } from '../host/storage';
import type { MediaFramePool } from '../media/frame-decoder';
import { ExcatCompositorBridge } from '../render/compositor-bridge';
import { planFrame, type PlannedLayer } from '../render/frame-planner';
import { estimateVideoBitrateBps, type ExportVideoSpec } from './export-capabilities';
import { createExportCanvas, createOutputFormat, setupOfflineExportAudio } from './export-surface';
import { createExportTarget, probeBestEncoderMode, type ExportEncoderMode, type ExportSinkMode, type FileSystemFileHandleLike } from './stream-target';

export interface ExportProgressEvent {
  readonly frame: number;
  readonly totalFrames: number;
  readonly percent: number;
  readonly stage: 'video' | 'audio' | 'mux';
  readonly fps?: number;
  readonly etaSec?: number;
  readonly encoderMode?: ExportEncoderMode;
  readonly sinkMode?: ExportSinkMode;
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

export async function exportTimelineVideo(params: {
  readonly doc: ExcatDocument;
  readonly framePool: MediaFramePool;
  readonly spec: ExportVideoSpec;
  readonly sequenceId?: string;
  readonly storage?: ExcatStorageAdapter;
  readonly projectId?: string;
  readonly pcmByMediaId?: Readonly<Record<string, Float32Array>>;
  readonly fileHandle?: FileSystemFileHandleLike | null;
  readonly useOpfsStream?: boolean;
  readonly startFrame?: number;
  readonly preRollFrames?: number;
  readonly signal?: AbortSignal;
  readonly onProgress?: (ev: ExportProgressEvent) => void;
}): Promise<{ readonly blob: Blob; readonly mimeType: string; readonly width: number; readonly height: number; readonly totalFrames: number; readonly sinkMode: ExportSinkMode; readonly encoderMode: ExportEncoderMode }> {
  const { doc, framePool, spec, sequenceId, storage, projectId, pcmByMediaId, signal, onProgress } = params;
  const durTicks = computeSequenceDuration(doc, sequenceId);
  const fpsVal = spec.fps.num / spec.fps.den;
  const durSec = Math.max(1 / fpsVal, ticksToSeconds(durTicks));
  const totalFrames = Math.max(1, Math.round(durSec * fpsVal));
  const frameDurSec = 1 / fpsVal;
  const startF = Math.max(0, Math.min(totalFrames - 1, params.startFrame ?? 0));
  const preRoll = Math.max(0, Math.min(startF, params.preRollFrames ?? 3));

  const canvas = createExportCanvas(spec.width, spec.height);
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new Error('Unable to acquire 2D context for export');
  const compositor = new ExcatCompositorBridge();
  await compositor.ensureInitialized();

  const probe = await probeBestEncoderMode(spec.width, spec.height, fpsVal, spec.codec, spec.container);
  const targetHandle = await createExportTarget({ fileHandle: params.fileHandle, useOpfsStream: params.useOpfsStream });
  const output = new Output({ format: createOutputFormat(spec.container), target: targetHandle.target });
  const hdrTag = spec.colorDepth === '10bit' && spec.hdrTransfer && spec.hdrTransfer !== 'sdr' ? spec.hdrTransfer : undefined;
  const videoSource = new CanvasSource(canvas, {
    codec: probe.codec,
    bitrate: estimateVideoBitrateBps(spec),
    keyFrameInterval: 2,
    ...(hdrTag ? { colorSpace: { transfer: hdrTag === 'pq' ? 'pq' : 'hlg', primaries: 'bt2020' } } : {}),
  } as ConstructorParameters<typeof CanvasSource>[1]);
  output.addVideoTrack(videoSource, { frameRate: fpsVal });

  const temporalStore = new TemporalEffectStateStore();
  const { audioSource, audioPlanar, spectrumCache } = setupOfflineExportAudio({ output, doc, sequenceId, spec, pcmByMediaId, durSec, fpsVal });

  await output.start();
  let lastPct = 0;
  const startWallMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const renderExportAt = async (fIdx: number) => {
    const at = frameToTicks(fIdx, spec.fps);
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
    compositor.render(ctx, plan, (layer: PlannedLayer) => frameMap.get(layer.clipId) ?? null, { temporalStore, frameIndex: fIdx, spectrumCache });
  };

  try {
    for (let pf = startF - preRoll; pf < startF; pf += 1) {
      if (signal?.aborted) throw new Error('Export cancelled');
      await renderExportAt(pf);
    }
    for (let f = startF; f < totalFrames; f += 1) {
      if (signal?.aborted) throw new Error('Export cancelled');
      await renderExportAt(f);
      await videoSource.add((f - startF) * frameDurSec, frameDurSec);

      const elapsedSec = Math.max(0.05, ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startWallMs) / 1000);
      const done = f - startF + 1;
      const exportFps = done / elapsedSec;
      const pct = Math.max(lastPct, Math.min(92, Math.round((done / Math.max(1, totalFrames - startF)) * 92)));
      lastPct = pct;
      if (storage && projectId && (done % 15 === 0 || f + 1 === totalFrames)) {
        void writeExportCheckpoint(storage, { projectId, specKey: `${spec.container}_${spec.width}x${spec.height}`, completedFrames: f + 1, totalFrames, updatedAt: new Date().toISOString() });
      }
      onProgress?.({ frame: f + 1, totalFrames, percent: pct, stage: 'video', fps: exportFps, etaSec: (totalFrames - f - 1) / Math.max(0.1, exportFps), encoderMode: probe.mode, sinkMode: targetHandle.sinkMode });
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
    await targetHandle.abort();
    throw err;
  }

  const mimeType = await output.getMimeType().catch(() => `video/${spec.container}`);
  const blob = await targetHandle.finalizeToBlob(mimeType);
  onProgress?.({ frame: totalFrames, totalFrames, percent: 100, stage: 'mux', encoderMode: probe.mode, sinkMode: targetHandle.sinkMode });
  return { blob, mimeType, width: spec.width, height: spec.height, totalFrames, sinkMode: targetHandle.sinkMode, encoderMode: probe.mode };
}
