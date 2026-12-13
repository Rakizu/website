// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

/** Dual-clip WebGPU transition shader for Fisheye Spin, Luma Matte/Ink Bleed & Displacement. */
export const EXCAT_TRANS_OPTICS_WGSL = /* wgsl */ `
struct TransOpticsUniforms {
  progress: f32,
  feather: f32,
  kMax: f32,
  omega: f32,
  dispAmp: f32,
  mode: f32,      // 0: LumaMatte, 1: FisheyeSpin, 2: Displacement
  invertMatte: f32,
  pad: f32,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var clipATex: texture_2d<f32>;
@group(0) @binding(2) var clipBTex: texture_2d<f32>;
@group(0) @binding(3) var matteTex: texture_2d<f32>;
@group(0) @binding(4) var<uniform> u: TransOpticsUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn mirrorUvOpt(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

@fragment
fn fs_trans_optics(in: VertexOut) -> @location(0) vec4<f32> {
  let m = i32(round(u.mode));
  let p = clamp(u.progress, 0.0, 1.0);

  if (m == 1) {
    let d = in.uv - vec2<f32>(0.5);
    let r = length(d);
    let theta = atan2(d.y, d.x) + clamp(u.omega, -12.56, 12.56) * p;
    let k = clamp(u.kMax, -2.0, 2.0) * sin(3.14159265 * p);
    let rp = r * (1.0 + k * r * r);
    let fuv = mirrorUvOpt(vec2<f32>(0.5) + vec2<f32>(cos(theta), sin(theta)) * rp);
    let cA = textureSampleLevel(clipATex, samp, fuv, 0.0);
    let cB = textureSampleLevel(clipBTex, samp, fuv, 0.0);
    return mix(cA, cB, smoothstep(0.4, 0.6, p));
  }

  if (m == 2) {
    let env = clamp(u.dispAmp, 0.0, 0.35) * sin(3.14159265 * p);
    let mapCol = textureSampleLevel(matteTex, samp, in.uv, 0.0).rg * 2.0 - vec2<f32>(1.0);
    let cA = textureSampleLevel(clipATex, samp, mirrorUvOpt(in.uv + mapCol * env), 0.0);
    let cB = textureSampleLevel(clipBTex, samp, mirrorUvOpt(in.uv - mapCol * env), 0.0);
    return mix(cA, cB, smoothstep(0.35, 0.65, p));
  }

  let rawMatte = textureSampleLevel(matteTex, samp, in.uv, 0.0).rgb;
  let luma = dot(rawMatte, vec3<f32>(0.2126, 0.7152, 0.0722));
  let lm = select(luma, 1.0 - luma, u.invertMatte > 0.5);
  let w = clamp(u.feather, 0.01, 0.45);
  let alpha = smoothstep(p - w, p + w, lm);
  let cA = textureSampleLevel(clipATex, samp, in.uv, 0.0);
  let cB = textureSampleLevel(clipBTex, samp, in.uv, 0.0);
  return mix(cA, cB, alpha);
}
`;
