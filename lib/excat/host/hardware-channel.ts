// SPDX-License-Identifier: MIT

export type HostRenderPath =
  | 'webgpu-external-0copy'
  | 'webgpu-tex2d'
  | 'webgpu-multipass'
  | 'webgpu-transition'
  | 'canvas2d'
  | 'native-host';

export interface HostHardwareCapabilities {
  readonly transport: 'native-host' | 'browser-ipc';
  readonly webgpuExternalTexture: boolean;
  readonly webcodecsHwDecode: boolean;
  readonly webcodecsHwEncode: boolean;
  readonly opfsDirectStream: boolean;
}

export interface HostHardwareStats {
  readonly activeRenderPath: HostRenderPath;
  readonly hwDecodedFrames: number;
  readonly hwDroppedFrames: number;
  readonly activeVideoSlots: number;
  readonly logicalCores: number;
  readonly warmWorkers: number;
  readonly busyWorkers: number;
  readonly shaderLod: 0 | 1 | 2;
  readonly targetFps: number;
  readonly lastFrameSubmits: number;
}

export interface NativeHostBridge {
  readonly invoke: <T = unknown>(method: string, params?: Record<string, unknown>) => Promise<T>;
}

const DEFAULT_CAPS: HostHardwareCapabilities = {
  transport: 'browser-ipc', webgpuExternalTexture: false, webcodecsHwDecode: false, webcodecsHwEncode: false, opfsDirectStream: false,
};

const DEFAULT_STATS: HostHardwareStats = {
  activeRenderPath: 'canvas2d', hwDecodedFrames: 0, hwDroppedFrames: 0, activeVideoSlots: 0,
  logicalCores: 4, warmWorkers: 0, busyWorkers: 0, shaderLod: 1, targetFps: 60, lastFrameSubmits: 0,
};

function getNativeBridge(): NativeHostBridge | null {
  const g = globalThis as unknown as { __EXCAT_NATIVE_HOST__?: NativeHostBridge };
  return g.__EXCAT_NATIVE_HOST__ && typeof g.__EXCAT_NATIVE_HOST__.invoke === 'function' ? g.__EXCAT_NATIVE_HOST__ : null;
}

async function checkHwCodec(kind: 'decode' | 'encode'): Promise<boolean> {
  try {
    if (kind === 'decode') {
      const VD = (globalThis as unknown as { VideoDecoder?: { isConfigSupported(c: Record<string, unknown>): Promise<{ supported?: boolean }> } }).VideoDecoder;
      if (!VD?.isConfigSupported) return false;
      return Boolean((await VD.isConfigSupported({ codec: 'avc1.64001f', hardwareAcceleration: 'prefer-hardware', optimizeForLatency: true }))?.supported);
    }
    const VE = (globalThis as unknown as { VideoEncoder?: { isConfigSupported(c: Record<string, unknown>): Promise<{ supported?: boolean }> } }).VideoEncoder;
    if (!VE?.isConfigSupported) return false;
    return Boolean((await VE.isConfigSupported({ codec: 'avc1.64001f', width: 1280, height: 720, hardwareAcceleration: 'prefer-hardware' }))?.supported);
  } catch { return false; }
}

export class ExcatHostHardwareChannel {
  private caps: HostHardwareCapabilities = DEFAULT_CAPS;
  private probePromise: Promise<HostHardwareCapabilities> | null = null;
  private stats: HostHardwareStats = DEFAULT_STATS;
  private lastQualityPublishMs = -Infinity;
  private lastSubmitsPublishMs = -Infinity;

  private publish(): void {
    (globalThis as unknown as Record<string, unknown>).__EXCAT_HW_CHANNEL__ = { capabilities: this.caps, stats: this.stats };
  }

  getCapabilities(): HostHardwareCapabilities { return this.caps; }
  getStats(): HostHardwareStats { return this.stats; }

  async probe(force = false): Promise<HostHardwareCapabilities> {
    if (this.probePromise && !force) return this.probePromise;
    this.probePromise = (async () => {
      const native = getNativeBridge();
      const hasGpu = typeof navigator !== 'undefined' && 'gpu' in navigator;
      const hasOpfs = typeof navigator !== 'undefined' && Boolean(navigator.storage && typeof navigator.storage.getDirectory === 'function');
      const [hwDec, hwEnc] = await Promise.all([checkHwCodec('decode'), checkHwCodec('encode')]);
      this.caps = { transport: native ? 'native-host' : 'browser-ipc', webgpuExternalTexture: hasGpu, webcodecsHwDecode: hwDec, webcodecsHwEncode: hwEnc, opfsDirectStream: hasOpfs };
      this.publish();
      return this.caps;
    })();
    return this.probePromise;
  }

  async invoke<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T> {
    const native = getNativeBridge();
    if (native) return native.invoke<T>(method, params);
    if (method === 'hardware.probe') return (await this.probe(Boolean(params?.force))) as unknown as T;
    if (method === 'hardware.stats') return this.stats as unknown as T;
    throw new Error(`Unsupported host hardware channel method: ${method}`);
  }

  recordRenderPath(activeRenderPath: HostRenderPath): void {
    if (this.stats.activeRenderPath === activeRenderPath) return;
    this.stats = { ...this.stats, activeRenderPath };
    this.publish();
  }

  recordVideoQuality(hwDecodedFrames: number, hwDroppedFrames: number, activeVideoSlots: number): void {
    const s = this.stats;
    if (s.hwDecodedFrames === hwDecodedFrames && s.hwDroppedFrames === hwDroppedFrames && s.activeVideoSlots === activeVideoSlots) return;
    this.stats = { ...s, hwDecodedFrames, hwDroppedFrames, activeVideoSlots };
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastQualityPublishMs < 250) return;
    this.lastQualityPublishMs = now;
    this.publish();
  }

  recordCoreStats(patch: { readonly logicalCores?: number; readonly warmWorkers?: number; readonly busyWorkers?: number; readonly shaderLod?: 0 | 1 | 2; readonly targetFps?: number }): void {
    this.stats = { ...this.stats, ...patch };
    this.publish();
  }

  recordFrameSubmits(lastFrameSubmits: number): void {
    if (this.stats.lastFrameSubmits === lastFrameSubmits) return;
    this.stats = { ...this.stats, lastFrameSubmits };
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastSubmitsPublishMs < 250) return;
    this.lastSubmitsPublishMs = now;
    this.publish();
  }

  resetForTest(): void {
    this.probePromise = null;
    this.caps = DEFAULT_CAPS;
    this.stats = DEFAULT_STATS;
    this.lastQualityPublishMs = -Infinity;
    this.lastSubmitsPublishMs = -Infinity;
    this.publish();
  }
}

export const excatHardwareChannel = new ExcatHostHardwareChannel();
