// SPDX-License-Identifier: MIT

import { EXCAT_COLOR_PASS_WGSL } from './wgsl-shaders';

interface GpuQueueLike {
  writeBuffer(buf: unknown, offset: number, data: BufferSource): void;
  writeTexture(dst: { texture: unknown }, data: BufferSource, layout: { bytesPerRow: number; rowsPerImage: number }, size: [number, number]): void;
  copyExternalImageToTexture(src: { source: CanvasImageSource }, dst: { texture: unknown }, size: [number, number]): void;
  submit(commands: unknown[]): void;
}

interface GpuDeviceLike {
  readonly queue: GpuQueueLike;
  createShaderModule(desc: { code: string }): unknown;
  createBuffer(desc: { size: number; usage: number }): unknown;
  createSampler(desc: { magFilter: string; minFilter: string }): unknown;
  createTexture(desc: { size: [number, number]; format: string; usage: number }): { createView(): unknown; destroy?: () => void };
  createRenderPipeline(desc: Record<string, unknown>): { getBindGroupLayout(idx: number): unknown };
  createBindGroup(desc: Record<string, unknown>): unknown;
  createCommandEncoder(): {
    beginRenderPass(desc: Record<string, unknown>): {
      setPipeline(p: unknown): void;
      setBindGroup(i: number, bg: unknown): void;
      draw(vertices: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  destroy?: () => void;
}

interface GpuCanvasContextLike {
  configure(desc: { device: GpuDeviceLike; format: string; alphaMode: string }): void;
  getCurrentTexture(): { createView(): unknown };
}

export interface WebGpuLayerParams {
  readonly exposure: number;
  readonly contrast: number;
  readonly saturation: number;
  readonly temperature: number;
  readonly vignette: number;
  readonly lutStrength?: number;
  readonly opacity?: number;
  readonly chromatic?: number;
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly rotationDeg?: number;
  readonly flipX?: boolean;
  readonly flipY?: boolean;
  readonly timeSec?: number;
}

export class ExcatWebGpuCompositor {
  private sourceTex: { createView(): unknown; destroy?: () => void } | null = null;
  private sourceSize: [number, number] = [0, 0];
  private lastLutKey = '';

  private constructor(
    private readonly device: GpuDeviceLike,
    private readonly context: GpuCanvasContextLike,
    private readonly pipeline: { getBindGroupLayout(idx: number): unknown },
    private readonly sampler: unknown,
    private readonly uniformBuffer: unknown,
    private readonly lutTexture: { createView(): unknown; destroy?: () => void }
  ) {}

  static isAvailable(): boolean {
    return typeof navigator !== 'undefined' && 'gpu' in navigator;
  }

  static async create(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<ExcatWebGpuCompositor | null> {
    if (!ExcatWebGpuCompositor.isAvailable()) return null;
    try {
      const navGpu = (navigator as unknown as { gpu: { requestAdapter(): Promise<{ requestDevice(): Promise<GpuDeviceLike> } | null>; getPreferredCanvasFormat(): string } }).gpu;
      const adapter = await navGpu.requestAdapter();
      if (!adapter) return null;
      const device = await adapter.requestDevice();
      const context = canvas.getContext('webgpu') as unknown as GpuCanvasContextLike | null;
      if (!context) return null;

      const format = navGpu.getPreferredCanvasFormat();
      context.configure({ device, format, alphaMode: 'premultiplied' });

      const shader = device.createShaderModule({ code: EXCAT_COLOR_PASS_WGSL });
      const pipeline = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module: shader, entryPoint: 'vs_main' },
        fragment: { module: shader, entryPoint: 'fs_main', targets: [{ format }] },
        primitive: { topology: 'triangle-strip' },
      });

      const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
      // 16 float32 values = 64 bytes, matching GradeUniforms.
      const uniformBuffer = device.createBuffer({ size: 64, usage: 0x0040 | 0x0008 });
      const lutTexture = device.createTexture({ size: [289, 17], format: 'rgba8unorm', usage: 0x0004 | 0x0002 });

      return new ExcatWebGpuCompositor(device, context, pipeline, sampler, uniformBuffer, lutTexture);
    } catch {
      return null;
    }
  }

  uploadLut17(key: string, rgbaAtlas: Uint8Array): void {
    if (this.lastLutKey === key || rgbaAtlas.byteLength !== 289 * 17 * 4) return;
    this.device.queue.writeTexture(
      { texture: this.lutTexture },
      rgbaAtlas as unknown as BufferSource,
      { bytesPerRow: 289 * 4, rowsPerImage: 17 },
      [289, 17]
    );
    this.lastLutKey = key;
  }

  renderLayerTexture(source: CanvasImageSource, params: WebGpuLayerParams): void {
    const s = source as { videoWidth?: number; naturalWidth?: number; width?: number; videoHeight?: number; naturalHeight?: number; height?: number };
    const w = Math.max(1, s.videoWidth || s.naturalWidth || (typeof s.width === 'number' ? s.width : 1));
    const h = Math.max(1, s.videoHeight || s.naturalHeight || (typeof s.height === 'number' ? s.height : 1));

    if (!this.sourceTex || this.sourceSize[0] !== w || this.sourceSize[1] !== h) {
      this.sourceTex?.destroy?.();
      this.sourceTex = this.device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: 0x0004 | 0x0002 | 0x0010 });
      this.sourceSize = [w, h];
    }

    this.device.queue.copyExternalImageToTexture({ source }, { texture: this.sourceTex }, [w, h]);
    const rad = ((params.rotationDeg ?? 0) * Math.PI) / 180;
    const scale = Math.max(0.05, params.scale ?? 1);
    const uniformData = new Float32Array([
      params.exposure, params.contrast, params.saturation, params.temperature,
      params.vignette, params.lutStrength ?? 0, params.opacity ?? 1, params.chromatic ?? 0,
      params.x ?? 0, params.y ?? 0, 1 / scale, Math.cos(rad),
      Math.sin(rad), params.flipX ? -1 : 1, params.flipY ? -1 : 1, params.timeSec ?? 0,
    ]);
    this.device.queue.writeBuffer(this.uniformBuffer, 0, uniformData);

    const bindGroup = this.device.createBindGroup({
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: this.sampler },
        { binding: 1, resource: this.sourceTex.createView() },
        { binding: 2, resource: this.lutTexture.createView() },
        { binding: 3, resource: this.uniformBuffer },
      ],
    });

    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [{ view: this.context.getCurrentTexture().createView(), loadOp: 'clear', clearValue: { r: 0, g: 0, b: 0, a: 1 }, storeOp: 'store' }],
    });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, bindGroup);
    pass.draw(4);
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  dispose(): void {
    this.sourceTex?.destroy?.();
    this.lutTexture.destroy?.();
    this.device.destroy?.();
  }
}
