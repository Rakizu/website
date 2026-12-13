// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

/** Dual-clip WebGPU transition shader for Whip Pan Blur, Exponential Seamless Zoom & Shutter Roll. */
export const EXCAT_TRANS_MOTION_WGSL = /* wgsl */ `
struct TransMotionUniforms {
  progress: f32,
  velocity: f32,
  zoomK: f32,
  mode: f32,      // 0: WhipPan, 1: SeamlessZoom, 2: ShutterRoll
  dirX: f32,
  dirY: f32,
  rolls: f32,
  samples: f32,   // clamped [1..32]
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var clipATex: texture_2d<f32>;
@group(0) @binding(2) var clipBTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: TransMotionUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn mirrorUvTr(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

@fragment
fn fs_trans_motion(in: VertexOut) -> @location(0) vec4<f32> {
  let m = i32(round(u.mode));
  let n = u32(clamp(i32(round(u.samples)), 1, 32));
  let p = clamp(u.progress, 0.0, 1.0);

  if (m == 2) {
    let shiftV = in.uv.y + u.rolls * p;
    let fv = shiftV - floor(shiftV);
    if (fv >= 0.97) { return vec4<f32>(0.0, 0.0, 0.0, 1.0); }
    let suv = mirrorUvTr(vec2<f32>(in.uv.x, fv));
    let a = textureSampleLevel(clipATex, samp, suv, 0.0);
    let b = textureSampleLevel(clipBTex, samp, suv, 0.0);
    return mix(a, b, step(0.5, p));
  }

  if (m == 1) {
    let sA = exp(clamp(u.zoomK, 0.1, 4.0) * p);
    let sB = exp(clamp(u.zoomK, 0.1, 4.0) * (p - 1.0));
    let dir = in.uv - vec2<f32>(0.5);
    var accA = vec4<f32>(0.0);
    var accB = vec4<f32>(0.0);
    let invN = 1.0 / f32(n);
    for (var i: u32 = 0u; i < n; i = i + 1u) {
      let blurStep = 1.0 - (f32(i) * invN) * clamp(abs(u.velocity), 0.0, 0.25);
      let uvA = mirrorUvTr((dir * blurStep) / max(sA, 0.001) + vec2<f32>(0.5));
      let uvB = mirrorUvTr((dir * blurStep) / max(sB, 0.001) + vec2<f32>(0.5));
      accA = accA + textureSampleLevel(clipATex, samp, uvA, 0.0);
      accB = accB + textureSampleLevel(clipBTex, samp, uvB, 0.0);
    }
    return mix(accA * invN, accB * invN, smoothstep(0.42, 0.58, p));
  }

  let offset = vec2<f32>(u.dirX, u.dirY) * p;
  let stepVec = vec2<f32>(u.dirX, u.dirY) * clamp(u.velocity, 0.0, 0.18);
  var col = vec4<f32>(0.0);
  let invN = 1.0 / f32(n);
  for (var i: u32 = 0u; i < n; i = i + 1u) {
    let f = f32(i) * invN - 0.5;
    let uvA = in.uv + offset + stepVec * f;
    let showB = uvA.x < 0.0 || uvA.x > 1.0 || uvA.y < 0.0 || uvA.y > 1.0;
    let suvA = mirrorUvTr(uvA);
    let suvB = mirrorUvTr(in.uv + offset - vec2<f32>(u.dirX, u.dirY) + stepVec * f);
    col = col + select(textureSampleLevel(clipATex, samp, suvA, 0.0), textureSampleLevel(clipBTex, samp, suvB, 0.0), showB);
  }
  return col * invN;
}
`;
