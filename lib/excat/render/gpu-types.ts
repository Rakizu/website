// SPDX-License-Identifier: MIT

export interface GpuTextureLike {
  createView(): unknown;
  destroy?: () => void;
}

export interface GpuQueueLike {
  writeBuffer(buf: unknown, offset: number, data: BufferSource): void;
  writeTexture(
    dst: { texture: unknown },
    data: BufferSource,
    layout: { bytesPerRow: number; rowsPerImage: number },
    size: [number, number]
  ): void;
  copyExternalImageToTexture(src: { source: CanvasImageSource }, dst: { texture: unknown }, size: [number, number]): void;
  submit(commands: unknown[]): void;
}

export interface GpuPipelineLike {
  getBindGroupLayout(idx: number): unknown;
}

export interface GpuDeviceLike {
  readonly queue: GpuQueueLike;
  createShaderModule(desc: { code: string }): unknown;
  createBuffer(desc: { size: number; usage: number }): unknown;
  createSampler(desc: { magFilter: string; minFilter: string }): unknown;
  createTexture(desc: { size: [number, number]; format: string; usage: number }): GpuTextureLike;
  createRenderPipeline(desc: Record<string, unknown>): GpuPipelineLike;
  createBindGroup(desc: Record<string, unknown>): unknown;
  importExternalTexture?(desc: { source: CanvasImageSource }): unknown;
  createCommandEncoder(): {
    beginRenderPass(desc: Record<string, unknown>): {
      setPipeline(p: unknown): void;
      setBindGroup(i: number, bg: unknown): void;
      draw(vertices: number): void;
      end(): void;
    };
    finish(): unknown;
  };
  destroyed?: Promise<{ reason?: string }>;
  destroy?: () => void;
}

export interface GpuCanvasContextLike {
  configure(desc: { device: GpuDeviceLike; format: string; alphaMode: string }): void;
  getCurrentTexture(): { createView(): unknown };
}
