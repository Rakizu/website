// SPDX-License-Identifier: MIT

import { BufferTarget, StreamTarget, type StreamTargetChunk, type Target } from 'mediabunny';
import type { ExportContainer, ExportVideoCodec } from './export-capabilities';

export type ExportSinkMode = 'file-stream' | 'opfs-stream' | 'memory-buffer';
export type ExportEncoderMode = 'hardware' | 'software';

export interface FileSystemWritableLike {
  write(data: { type: 'write'; data: Uint8Array; position: number }): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}

export interface FileSystemFileHandleLike {
  createWritable(): Promise<FileSystemWritableLike>;
  getFile?(): Promise<File>;
}

export interface ExportTargetHandle {
  readonly target: Target;
  readonly sinkMode: ExportSinkMode;
  finalizeToBlob(mimeType: string): Promise<Blob>;
  abort(): Promise<void>;
}

const CODEC_STRINGS: Record<ExportVideoCodec, string> = {
  avc: 'avc1.4d002a',
  hevc: 'hvc1.1.6.L120.B0',
  vp9: 'vp09.00.41.08',
  av1: 'av01.0.08M.08',
};

const CONTAINER_FALLBACKS: Record<ExportContainer, readonly ExportVideoCodec[]> = {
  mp4: ['avc', 'vp9', 'av1', 'hevc'],
  mov: ['avc', 'hevc'],
  webm: ['vp9', 'av1'],
};

/** Probes VideoEncoder in priority order (hardware first, then software fallback). */
export async function probeBestEncoderMode(
  width: number,
  height: number,
  fps: number,
  preferred: ExportVideoCodec,
  container: ExportContainer
): Promise<{ readonly codec: ExportVideoCodec; readonly mode: ExportEncoderMode }> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoEncoder.isConfigSupported !== 'function') {
    return { codec: preferred, mode: 'software' };
  }
  const order = [preferred, ...CONTAINER_FALLBACKS[container].filter((c) => c !== preferred)];
  const evenW = Math.max(2, Math.round(width) & ~1);
  const evenH = Math.max(2, Math.round(height) & ~1);
  for (const accel of ['prefer-hardware', 'prefer-software'] as const) {
    for (const codec of order) {
      try {
        const res = await VideoEncoder.isConfigSupported({
          codec: CODEC_STRINGS[codec],
          width: evenW,
          height: evenH,
          framerate: Math.max(1, fps),
          hardwareAcceleration: accel,
        });
        if (res.supported) {
          return { codec, mode: accel === 'prefer-hardware' ? 'hardware' : 'software' };
        }
      } catch {
        // Skip unsupported codec probe and try next entry
      }
    }
  }
  return { codec: preferred, mode: 'software' };
}

export function supportsSaveFilePicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as { showSaveFilePicker?: unknown }).showSaveFilePicker === 'function';
}

export async function pickSaveFileHandle(
  suggestedName: string,
  container: ExportContainer
): Promise<{ readonly status: 'picked'; readonly handle: FileSystemFileHandleLike } | { readonly status: 'cancelled' | 'unsupported' }> {
  const picker = typeof window !== 'undefined'
    ? (window as { showSaveFilePicker?: (opts: unknown) => Promise<FileSystemFileHandleLike> }).showSaveFilePicker
    : undefined;
  if (typeof picker !== 'function') return { status: 'unsupported' };
  try {
    const handle = await picker({
      suggestedName: `${suggestedName}.${container}`,
      types: [{ description: `${container.toUpperCase()} Video`, accept: { [`video/${container}`]: [`.${container}`] } }],
    });
    return { status: 'picked', handle };
  } catch {
    return { status: 'cancelled' };
  }
}

function wrapWritableTarget(writable: FileSystemWritableLike): Target {
  const ws = new WritableStream<StreamTargetChunk>({
    write: (chunk) => writable.write({ type: 'write', data: chunk.data, position: chunk.position }),
    close: () => writable.close(),
    abort: () => (writable.abort ? writable.abort() : writable.close()),
  });
  return new StreamTarget(ws, { chunked: true, chunkSize: 4 * 1024 * 1024 });
}

export async function createExportTarget(opts?: {
  readonly fileHandle?: FileSystemFileHandleLike | null;
  readonly useOpfsStream?: boolean;
  readonly tempName?: string;
}): Promise<ExportTargetHandle> {
  if (opts?.fileHandle) {
    const writable = await opts.fileHandle.createWritable();
    const target = wrapWritableTarget(writable);
    let closed = false;
    return {
      target,
      sinkMode: 'file-stream',
      finalizeToBlob: async (mimeType) => {
        if (!closed) { closed = true; await writable.close().catch(() => undefined); }
        return new Blob([], { type: mimeType });
      },
      abort: async () => {
        if (!closed) { closed = true; await (writable.abort?.() ?? writable.close()).catch(() => undefined); }
      },
    };
  }

  if (opts?.useOpfsStream && typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('excat-export-tmp', { create: true });
      const fileName = opts.tempName ?? `export_${Date.now()}.bin`;
      const tmpHandle = await dir.getFileHandle(fileName, { create: true });
      const writable = await (tmpHandle as unknown as FileSystemFileHandleLike).createWritable();
      const target = wrapWritableTarget(writable);
      let cleaned = false;
      const cleanup = async () => {
        if (cleaned) return;
        cleaned = true;
        await dir.removeEntry(fileName).catch(() => undefined);
      };
      return {
        target,
        sinkMode: 'opfs-stream',
        finalizeToBlob: async (mimeType) => {
          await writable.close().catch(() => undefined);
          const file = await tmpHandle.getFile();
          const buf = await file.arrayBuffer();
          await cleanup();
          return new Blob([buf], { type: mimeType });
        },
        abort: async () => {
          await (writable.abort?.() ?? writable.close()).catch(() => undefined);
          await cleanup();
        },
      };
    } catch {
      // Fall through cleanly to BufferTarget
    }
  }

  const bufferTarget = new BufferTarget();
  return {
    target: bufferTarget,
    sinkMode: 'memory-buffer',
    finalizeToBlob: async (mimeType) => {
      if (!bufferTarget.buffer) throw new Error('Exporter finalized with empty output buffer');
      return new Blob([bufferTarget.buffer], { type: mimeType });
    },
    abort: async () => undefined,
  };
}
