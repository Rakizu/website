// SPDX-License-Identifier: MIT

import type { ClipItem, ExcatDocument, MediaAsset } from '../core/types';
import type { ExportVideoSpec } from '../export/export-capabilities';
import type { ExportEncoderMode, ExportSinkMode, FileSystemFileHandleLike } from '../export/stream-target';
import type { ExportProgressEvent } from '../export/video-exporter';

export interface WorkerMediaItem {
  readonly id: string;
  readonly kind: 'video' | 'audio' | 'image';
  readonly blob: Blob;
  readonly proxy?: Blob;
  readonly fingerprint?: string;
}

export type ExcatWorkerRequest =
  | {
      readonly type: 'export-video';
      readonly doc: ExcatDocument;
      readonly spec: ExportVideoSpec;
      readonly projectId: string;
      readonly mediaItems: readonly WorkerMediaItem[];
      readonly pcmByMediaId: Readonly<Record<string, Float32Array>>;
      readonly fileHandle?: FileSystemFileHandleLike | null;
      readonly useOpfsStream?: boolean;
    }
  | {
      readonly type: 'proxy-transcode';
      readonly projectId: string;
      readonly sourceBlob: Blob;
      readonly fingerprint: string;
    }
  | {
      readonly type: 'cutout-scan';
      readonly projectId: string;
      readonly asset: MediaAsset;
      readonly clip: ClipItem;
      readonly sourceBlob: Blob;
    }
  | {
      readonly type: 'filmstrip-extract';
      readonly sourceBlob: Blob;
      readonly count: number;
      readonly thumbHeight: number;
    }
  | { readonly type: 'abort' };

export type ExcatWorkerResponse =
  | { readonly type: 'progress'; readonly percent: number; readonly stage: string; readonly exportEvent?: ExportProgressEvent }
  | { readonly type: 'export-done'; readonly blob: Blob; readonly mimeType: string; readonly width: number; readonly height: number; readonly totalFrames: number; readonly sinkMode?: ExportSinkMode; readonly encoderMode?: ExportEncoderMode }
  | { readonly type: 'proxy-done'; readonly cachePath: string; readonly cached: boolean }
  | { readonly type: 'cutout-done'; readonly savedFrames: number }
  | { readonly type: 'filmstrip-done'; readonly frames: readonly Blob[] }
  | { readonly type: 'error'; readonly message: string };
