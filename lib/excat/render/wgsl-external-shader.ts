// SPDX-License-Identifier: MIT

import { EXCAT_FX_LAYER_WGSL } from './wgsl-fx-shader';

// Zero-copy GPUExternalTexture variant of EXCAT_FX_LAYER_WGSL for hardware NV12/IOSurface frames.
export const EXCAT_FX_EXTERNAL_WGSL = EXCAT_FX_LAYER_WGSL
  .replace('var srcTex: texture_2d<f32>;', 'var srcTex: texture_external;')
  .replace('textureSampleLevel(srcTex, srcSamp, uv, 0.0)', 'textureSampleBaseClampToEdge(srcTex, srcSamp, uv)');
