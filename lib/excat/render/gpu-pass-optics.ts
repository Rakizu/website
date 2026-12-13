// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

/** Dual-Kawase Deep Glow & Film Halation WGSL Multi-Pass Shader Modules. */
export const EXCAT_OPTICS_PASS_WGSL = /* wgsl */ `
struct OpticsPassUniforms {
  threshold: f32,
  intensity: f32,
  falloff: f32,
  texelX: f32,
  texelY: f32,
  passKind: f32, // 0: Threshold+HalationExtract, 1: KawaseDown, 2: KawaseUp, 3: OpticalFlowVel
  gammaAmt: f32,
  pad: f32,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var texA: texture_2d<f32>;
@group(0) @binding(2) var texB: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: OpticsPassUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

@fragment
fn fs_optics_pass(in: VertexOut) -> @location(0) vec4<f32> {
  let kind = i32(round(u.passKind));
  let uv = in.uv;
  let d = vec2<f32>(u.texelX, u.texelY);

  if (kind == 0) {
    let col = textureSampleLevel(texA, samp, uv, 0.0).rgb;
    let lin = pow(max(col, vec3<f32>(0.0)), vec3<f32>(2.2));
    let luma = dot(lin, vec3<f32>(0.2126, 0.7152, 0.0722));
    let w = max(0.0, luma - u.threshold) / max(luma, 0.0001);
    return vec4<f32>(lin * w * u.intensity, 1.0);
  }
  if (kind == 1) {
    var acc = textureSampleLevel(texA, samp, uv, 0.0) * 4.0;
    acc = acc + textureSampleLevel(texA, samp, uv - d, 0.0);
    acc = acc + textureSampleLevel(texA, samp, uv + d, 0.0);
    acc = acc + textureSampleLevel(texA, samp, uv + vec2<f32>(d.x, -d.y), 0.0);
    acc = acc + textureSampleLevel(texA, samp, uv + vec2<f32>(-d.x, d.y), 0.0);
    return acc / 8.0;
  }
  if (kind == 2) {
    let base = textureSampleLevel(texA, samp, uv, 0.0);
    let up = textureSampleLevel(texB, samp, uv, 0.0);
    return vec4<f32>(pow(max(base.rgb + up.rgb * clamp(u.falloff, 0.1, 0.95), vec3<f32>(0.0)), vec3<f32>(1.0 / 2.2)), 1.0);
  }
  // Kind 3: Lucas-Kanade Per-Pixel Velocity Buffer (curTex=texA, prevTex=texB)
  let c0 = dot(textureSampleLevel(texA, samp, uv, 0.0).rgb, vec3<f32>(0.299, 0.587, 0.114));
  let p0 = dot(textureSampleLevel(texB, samp, uv, 0.0).rgb, vec3<f32>(0.299, 0.587, 0.114));
  let ix = dot(textureSampleLevel(texA, samp, uv + vec2<f32>(d.x, 0.0), 0.0).rgb - textureSampleLevel(texA, samp, uv - vec2<f32>(d.x, 0.0), 0.0).rgb, vec3<f32>(0.299, 0.587, 0.114)) * 0.5;
  let iy = dot(textureSampleLevel(texA, samp, uv + vec2<f32>(0.0, d.y), 0.0).rgb - textureSampleLevel(texA, samp, uv - vec2<f32>(0.0, d.y), 0.0).rgb, vec3<f32>(0.299, 0.587, 0.114)) * 0.5;
  let it = c0 - p0;
  let denom = ix * ix + iy * iy + 0.002;
  let vx = clamp((-ix * it) / denom, -0.08, 0.08);
  let vy = clamp((-iy * it) / denom, -0.08, 0.08);
  return vec4<f32>(vx, vy, 0.0, 1.0);
}
`;

export class OpticalFlowContinuityTracker {
  private lastFrameIndex = new Map<string, number>();

  /** Resets previous-frame Optical Flow history whenever seeking jumps or clip changes. */
  shouldReusePrevFrame(clipId: string, frameIndex: number): boolean {
    const prev = this.lastFrameIndex.get(clipId);
    this.lastFrameIndex.set(clipId, frameIndex);
    return prev !== undefined && frameIndex === prev + 1;
  }

  resetClip(clipId: string): void {
    this.lastFrameIndex.delete(clipId);
  }
}
