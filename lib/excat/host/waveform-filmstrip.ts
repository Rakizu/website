// SPDX-License-Identifier: MIT

import { ALL_FORMATS, AudioBufferSink, BlobSource, CanvasSink, Input } from 'mediabunny';
import { hashStringHex, writeAtomic, type ExcatStorageAdapter } from './storage';

export function computeWaveformPeaks(samples: Float32Array, bins: number): Float32Array {
  const safeBins = Math.max(1, Math.floor(bins));
  const peaks = new Float32Array(safeBins);
  if (samples.length === 0) return peaks;

  const stride = samples.length / safeBins;
  for (let b = 0; b < safeBins; b += 1) {
    const start = Math.floor(b * stride);
    const end = Math.max(start + 1, Math.min(samples.length, Math.floor((b + 1) * stride)));
    let maxVal = 0;
    for (let i = start; i < end; i += 1) {
      const abs = Math.abs(samples[i]);
      if (abs > maxVal) maxVal = abs;
    }
    peaks[b] = Math.min(1, maxVal);
  }
  return peaks;
}

export function extractFilmstripTimestamps(durationSec: number, count: number): number[] {
  if (!Number.isFinite(durationSec) || durationSec <= 0 || count <= 0) return [];
  const safeCount = Math.max(1, Math.floor(count));
  const out: number[] = [];
  for (let i = 0; i < safeCount; i += 1) {
    out.push(((i + 0.5) / safeCount) * durationSec);
  }
  return out;
}

export async function extractAndCacheWaveform(
  storage: ExcatStorageAdapter,
  projectId: string,
  sourceBlob: Blob,
  fingerprint: string,
  bins = 256
): Promise<Float32Array> {
  const safeBins = Math.max(16, Math.floor(bins));
  const cachePath = `projects/${projectId}/cache/waveforms/${hashStringHex(fingerprint)}_${safeBins}.f32`;
  const cached = await storage.readBytes(cachePath);
  if (cached && cached.byteLength === safeBins * 4) {
    const aligned = new Uint8Array(cached.byteLength);
    aligned.set(cached);
    return new Float32Array(aligned.buffer);
  }

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(sourceBlob) });
  try {
    const audioTrack = await input.getPrimaryAudioTrack();
    if (!audioTrack) return new Float32Array(safeBins);

    const sink = new AudioBufferSink(audioTrack);
    const chunks: Float32Array[] = [];
    let totalSamples = 0;
    for await (const wrapped of sink.buffers()) {
      const ch0 = wrapped.buffer.getChannelData(0);
      const copy = new Float32Array(ch0.length);
      copy.set(ch0);
      chunks.push(copy);
      totalSamples += copy.length;
    }

    const merged = new Float32Array(totalSamples);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.length;
    }

    const peaks = computeWaveformPeaks(merged, safeBins);
    const rawBytes = new Uint8Array(peaks.buffer, peaks.byteOffset, peaks.byteLength);
    await writeAtomic(storage, cachePath, new Uint8Array(rawBytes));
    return peaks;
  } finally {
    input.dispose();
  }
}

async function canvasToBlob(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob | null> {
  if ('convertToBlob' in canvas && typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: 'image/webp', quality: 0.78 });
  }
  if ('toBlob' in canvas && typeof canvas.toBlob === 'function') {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.78);
    });
  }
  return null;
}

export async function extractFilmstripFrames(
  sourceBlob: Blob,
  count: number,
  thumbHeight = 54
): Promise<Blob[]> {
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(sourceBlob) });
  try {
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) return [];
    const duration = await videoTrack.computeDuration();
    const timestamps = extractFilmstripTimestamps(duration, count);
    if (timestamps.length === 0) return [];

    const sink = new CanvasSink(videoTrack, { height: Math.max(24, Math.round(thumbHeight)) });
    const out: Blob[] = [];
    for await (const wrapped of sink.canvasesAtTimestamps(timestamps)) {
      if (!wrapped) continue;
      const blob = await canvasToBlob(wrapped.canvas);
      if (blob) out.push(blob);
    }
    return out;
  } finally {
    input.dispose();
  }
}
