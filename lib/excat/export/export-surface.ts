// SPDX-License-Identifier: MIT

import {
  AudioSampleSource,
  MovOutputFormat,
  Mp4OutputFormat,
  Output,
  WebMOutputFormat,
} from 'mediabunny';
import type { ExcatDocument } from '../core/types';
import { collectAudioClipSpecs, mixAudioBuffersOffline } from '../media/audio-graph';
import { computeAudioSpectrumBins, type AudioSpectrumCache } from '../media/audio-spectrum-cache';
import { sequenceNeedsAudioSpectrum } from '../render/layer-fx-overlay';
import type { ExportVideoSpec } from './export-capabilities';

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
  readonly audioPlanar: Float32Array | null;
  readonly spectrumCache?: AudioSpectrumCache;
} {
  const { output, doc, sequenceId, spec, pcmByMediaId, durSec, fpsVal } = params;
  const needsSpectrum = sequenceNeedsAudioSpectrum(doc, sequenceId);
  if ((!spec.includeAudio && !needsSpectrum) || !pcmByMediaId) return { audioSource: null, audioPlanar: null };
  const audioSpecs = collectAudioClipSpecs(doc, sequenceId);
  if (audioSpecs.length === 0) return { audioSource: null, audioPlanar: null };

  const mixed = mixAudioBuffersOffline(audioSpecs, pcmByMediaId, durSec, 48_000);
  const spectrumCache = needsSpectrum ? computeAudioSpectrumBins(mixed.left, mixed.right, 48_000, fpsVal, 24) : undefined;
  if (!spec.includeAudio || typeof AudioData === 'undefined') {
    return { audioSource: null, audioPlanar: null, spectrumCache };
  }
  const audioPlanar = new Float32Array(mixed.left.length * 2);
  audioPlanar.set(mixed.left, 0);
  audioPlanar.set(mixed.right, mixed.left.length);
  const audioSource = new AudioSampleSource({ codec: spec.container === 'webm' ? 'opus' : 'aac', bitrate: 192_000 });
  output.addAudioTrack(audioSource);
  return { audioSource, audioPlanar, spectrumCache };
}
