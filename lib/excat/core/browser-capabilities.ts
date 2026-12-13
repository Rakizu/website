// SPDX-License-Identifier: MIT

export interface BrowserCapabilitiesReport {
  readonly webgpu: boolean;
  readonly webcodecs: boolean;
  readonly opfs: boolean;
  readonly opfsSyncHandle: boolean;
  readonly sharedArrayBuffer: boolean;
  readonly offscreenCanvas: boolean;
  readonly fileSystemAccessWrite: boolean;
  readonly audioWorklet: boolean;
}

/** Probes Web-Maximum runtime capabilities safely without side effects in SSR/Node. */
export function probeBrowserCapabilities(): BrowserCapabilitiesReport {
  const hasNav = typeof navigator !== 'undefined';
  const hasWin = typeof window !== 'undefined';
  const hasSelf = typeof globalThis !== 'undefined';

  const webgpu = hasNav && 'gpu' in navigator;
  const webcodecs = hasSelf && typeof (globalThis as Record<string, unknown>).VideoDecoder === 'function'
    && typeof (globalThis as Record<string, unknown>).VideoEncoder === 'function';
  const opfs = hasNav && Boolean(navigator.storage && typeof navigator.storage.getDirectory === 'function');
  const opfsSyncHandle = opfs && typeof (globalThis as Record<string, unknown>).FileSystemSyncAccessHandle !== 'undefined';
  const crossIsolated = Boolean((globalThis as Record<string, unknown>).crossOriginIsolated);
  const sharedArrayBuffer = crossIsolated && typeof SharedArrayBuffer !== 'undefined';
  const offscreenCanvas = typeof OffscreenCanvas !== 'undefined';
  const fileSystemAccessWrite = hasWin && typeof (window as unknown as Record<string, unknown>).showSaveFilePicker === 'function';
  const audioWorklet = hasSelf && typeof (globalThis as Record<string, unknown>).AudioWorkletNode === 'function';

  return {
    webgpu,
    webcodecs,
    opfs,
    opfsSyncHandle,
    sharedArrayBuffer,
    offscreenCanvas,
    fileSystemAccessWrite,
    audioWorklet,
  };
}
