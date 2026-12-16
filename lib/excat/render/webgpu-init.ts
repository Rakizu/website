// SPDX-License-Identifier: MIT

import { buildPipelineColorTarget, type GpuBlendMode, type GpuCanvasContextLike, type GpuDeviceLike, type GpuPipelineLike, type GpuTextureLike } from './gpu-types';
import { EXCAT_FX_EXTERNAL_WGSL } from './wgsl-external-shader';
import { EXCAT_FX_LAYER_WGSL } from './wgsl-fx-shader';

export function isExternalVideoSource(source: CanvasImageSource): boolean {
  const s = source as { __isExternalVideo?: boolean; readyState?: number; videoWidth?: number; codedWidth?: number };
  if (s.__isExternalVideo) return (s.readyState ?? 4) >= 2 && (s.videoWidth ?? 1) > 0;
  if (typeof HTMLVideoElement !== 'undefined' && source instanceof HTMLVideoElement) return source.readyState >= 2 && source.videoWidth > 0 && source.videoHeight > 0;
  if (typeof VideoFrame !== 'undefined' && source instanceof VideoFrame) return source.codedWidth > 0 && source.codedHeight > 0;
  return false;
}

export function getOrCreateCachedPipeline(
  device: GpuDeviceLike,
  targetPipelines: Map<string, GpuPipelineLike>,
  shaderModules: Map<string, unknown>,
  key: string,
  wgslCode: string,
  fsEntry: string,
  targetFormat: string,
  blendMode: GpuBlendMode = 'none'
): GpuPipelineLike {
  const cacheKey = `${key}:${targetFormat}:${blendMode}`;
  const hit = targetPipelines.get(cacheKey);
  if (hit) return hit;
  let mod = shaderModules.get(key);
  if (!mod) { mod = device.createShaderModule({ code: wgslCode }); shaderModules.set(key, mod); }
  const pipe = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: mod, entryPoint: 'vs_main' },
    fragment: { module: mod, entryPoint: fsEntry, targets: [buildPipelineColorTarget(targetFormat, blendMode)] },
    primitive: { topology: 'triangle-strip' },
  });
  targetPipelines.set(cacheKey, pipe);
  return pipe;
}

export interface DisplaySwapchainState {
  canvas: HTMLCanvasElement | null;
  context: GpuCanvasContextLike | null;
  configured: boolean;
}

export function attachDisplayCanvasState(state: DisplaySwapchainState, canvas: HTMLCanvasElement | null, testCtx?: GpuCanvasContextLike): void {
  if (testCtx) {
    state.canvas = canvas; state.context = testCtx; state.configured = true; return;
  }
  if (canvas === state.canvas) return;
  state.canvas = canvas;
  state.context = canvas ? (canvas.getContext('webgpu') as unknown as GpuCanvasContextLike | null) : null;
  state.configured = false;
}

export function resolveDisplaySwapchainView(state: DisplaySwapchainState, device: GpuDeviceLike, canvasFormat: string, w: number, h: number): unknown {
  if (state.canvas && (state.canvas.width !== w || state.canvas.height !== h)) {
    state.canvas.width = w; state.canvas.height = h; state.configured = false;
  }
  if (!state.configured && state.context) {
    state.context.configure({ device, format: canvasFormat, alphaMode: 'opaque' });
    state.configured = true;
  }
  return state.context!.getCurrentTexture().createView();
}

export interface WebGpuBootResult {
  readonly device: GpuDeviceLike;
  readonly context: GpuCanvasContextLike;
  readonly pipeline: GpuPipelineLike;
  readonly externalPipeline: GpuPipelineLike | null;
  readonly sampler: unknown;
  readonly lutTexture: GpuTextureLike;
  readonly supportsRgba16Float: boolean;
  readonly canvasFormat: string;
}

export async function bootWebGpuResources(canvas: HTMLCanvasElement | OffscreenCanvas): Promise<WebGpuBootResult | null> {
  if (typeof navigator === 'undefined' || !('gpu' in navigator)) return null;
  try {
    const navGpu = (navigator as unknown as { gpu: { requestAdapter(): Promise<{ requestDevice(): Promise<GpuDeviceLike>; features?: Set<string> } | null>; getPreferredCanvasFormat(): string } }).gpu;
    const adapter = await navGpu.requestAdapter();
    if (!adapter) return null;
    const supportsRgba16Float = Boolean(adapter.features?.has?.('shader-f16'));
    const device = await adapter.requestDevice();
    const context = canvas.getContext('webgpu') as unknown as GpuCanvasContextLike | null;
    if (!context) return null;
    const canvasFormat = navGpu.getPreferredCanvasFormat();
    context.configure({ device, format: canvasFormat, alphaMode: 'premultiplied' });
    const sh = device.createShaderModule({ code: EXCAT_FX_LAYER_WGSL });
    const pipeline = device.createRenderPipeline({ layout: 'auto', vertex: { module: sh, entryPoint: 'vs_main' }, fragment: { module: sh, entryPoint: 'fs_fx_main', targets: [buildPipelineColorTarget(canvasFormat)] }, primitive: { topology: 'triangle-strip' } });
    let externalPipeline: GpuPipelineLike | null = null;
    if (typeof device.importExternalTexture === 'function') {
      try {
        const esh = device.createShaderModule({ code: EXCAT_FX_EXTERNAL_WGSL });
        externalPipeline = device.createRenderPipeline({ layout: 'auto', vertex: { module: esh, entryPoint: 'vs_main' }, fragment: { module: esh, entryPoint: 'fs_fx_main', targets: [buildPipelineColorTarget(canvasFormat)] }, primitive: { topology: 'triangle-strip' } });
      } catch { externalPipeline = null; }
    }
    const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    const lutTexture = device.createTexture({ size: [289, 17], format: 'rgba8unorm', usage: 0x0004 | 0x0002 });
    return { device, context, pipeline, externalPipeline, sampler, lutTexture, supportsRgba16Float, canvasFormat };
  } catch { return null; }
}
