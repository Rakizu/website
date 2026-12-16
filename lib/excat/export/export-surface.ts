// SPDX-License-Identifier: MIT

import {
  AudioSample,
  AudioSampleSource,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import type { ExcatDocument } from '../core/types';
import { collectAudioClipSpecs, mixAudioRange, type AudioClipRenderSpec } from '../media/audio-graph';
import { computeAudioSpectrumBins, type AudioSpectrumCache } from '../media/audio-spectrum-cache';
import { sequenceNeedsAudioSpectrum } from '../render/layer-fx-overlay';
import type { ExportVideoSpec } from './export-capabilities';

const AUDIO_BLOCK_SEC = 10;

export function createExportCanvas(width: number, height: number): HTMLCanvasElement | OffscreenCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  if (typeof document !== 'undefined') {
    const el = document.createElement('canvas');
    el.width = width;
    el.height = height;
    return el;
  }
  throw new Error('No Canvas surface available for video export in this environment');
}

export function createOutputFormat(container: ExportVideoSpec['container']) {
  if (container === 'mov') return new MovOutputFormat();
  if (container === 'webm') return new WebMOutputFormat();
  return new Mp4OutputFormat();
}

export function setupOfflineExportAudio(params: {
  readonly output: Output;
  readonly doc: ExcatDocument;
  readonly sequenceId?: string;
  readonly spec: ExportVideoSpec;
  readonly pcmByMediaId?: Readonly<Record<string, Float32Array>>;
  readonly durSec: number;
  readonly fpsVal: number;
}): {
  readonly audioSource: AudioSampleSource | null;
  readonly audioSpecs: readonly AudioClipRenderSpec[];
  readonly spectrumCache?: AudioSpectrumCache;
} {
  const { output, doc, sequenceId, spec, pcmByMediaId, durSec, fpsVal } = params;
  const needsSpectrum = sequenceNeedsAudioSpectrum(doc, sequenceId);
  if ((!spec.includeAudio && !needsSpectrum) || !pcmByMediaId) return { audioSource: null, audioSpecs: [] };
  const audioSpecs = collectAudioClipSpecs(doc, sequenceId);
  if (audioSpecs.length === 0) return { audioSource: null, audioSpecs: [] };

  let spectrumCache: AudioSpectrumCache | undefined;
  if (needsSpectrum) {
    const allFrames: Float32Array[] = [];
    const blockSec = AUDIO_BLOCK_SEC;
    const clipCache = new Map<string, Float32Array>();
    for (let t = 0; t < durSec; t += blockSec) {
      const len = Math.min(blockSec, durSec - t);
      const blk = mixAudioRange(audioSpecs, pcmByMediaId, t, len, durSec, 48_000, clipCache);
      allFrames.push(...computeAudioSpectrumBins(blk.left, blk.right, 48_000, fpsVal, 24).frames);
    }
    spectrumCache = { fps: Math.max(1, fpsVal), bandCount: 24, frames: allFrames };
  }
  if (!spec.includeAudio || typeof AudioData === 'undefined') {
    return { audioSource: null, audioSpecs, spectrumCache };
  }
  const audioSource = new AudioSampleSource({ codec: spec.container === 'webm' ? 'opus' : 'aac', bitrate: 192_000 });
  output.addAudioTrack(audioSource);
  return { audioSource, audioSpecs, spectrumCache };
}

export async function feedStreamingExportAudio(params: {
  readonly audioSource: AudioSampleSource;
  readonly audioSpecs: readonly AudioClipRenderSpec[];
  readonly pcmByMediaId: Readonly<Record<string, Float32Array>>;
  readonly durSec: number;
}): Promise<void> {
  const { audioSource, audioSpecs, pcmByMediaId, durSec } = params;
  const clipCache = new Map<string, Float32Array>();
  for (let t = 0; t < durSec; t += AUDIO_BLOCK_SEC) {
    const blockDur = Math.min(AUDIO_BLOCK_SEC, durSec - t);
    const mixed = mixAudioRange(audioSpecs, pcmByMediaId, t, blockDur, durSec, 48_000, clipCache);
    const planar = new Float32Array(mixed.left.length * 2);
    planar.set(mixed.left, 0);
    planar.set(mixed.right, mixed.left.length);
    const sample = new AudioSample({ data: planar, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48_000, timestamp: t });
    try {
      await audioSource.add(sample);
    } finally {
      sample.close();
    }
  }
}
