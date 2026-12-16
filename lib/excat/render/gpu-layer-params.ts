// SPDX-License-Identifier: MIT

import { getCoreExecutionProfile } from '../core/device-tier';
import type { PlannedLayer } from './frame-planner';
import { planLayerGpuPasses, type GpuExtraPass } from './gpu-pass-planner';

export interface GpuLayerMapping {
  readonly supported: boolean;
  readonly uniforms: Float32Array;
  readonly extraPasses: readonly GpuExtraPass[];
  readonly lutKey?: string;
  readonly lutAtlas?: Uint8Array;
  readonly curveLut256?: Uint8Array;
}

export function buildGpuLayerUniforms(
  layer: PlannedLayer,
  planWidth: number,
  planHeight?: number,
  srcWidth?: number,
  srcHeight?: number
): GpuLayerMapping {
  const lod = getCoreExecutionProfile().shaderLod;
  return planLayerGpuPasses(
    layer,
    planWidth,
    planHeight ?? Math.round((planWidth * 9) / 16),
    srcWidth ?? planWidth,
    srcHeight ?? (planHeight ?? Math.round((planWidth * 9) / 16)),
    lod
  );
}
