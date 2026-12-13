// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

/** Dual-clip WebGPU shader for Premiere Film/Additive/Non-Additive Dissolve, Optics Comp, VR Mobius, Ripple & Glitch. */
export const EXCAT_TRANS_PRO_WGSL = /* wgsl */ `
struct TransProUniforms {
  progress: f32,
  mode: f32,     // 0:FilmDissolve, 1:Additive, 2:NonAdditive, 3:OpticsComp, 4:MobiusZoom, 5:Ripple, 6:ChromaZoom, 7:GlitchTear
  aspect: f32,
  feather: f32,
  paramA: f32,
  paramB: f32,
  samples: f32,
  pad: f32,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var clipATex: texture_2d<f32>;
@group(0) @binding(2) var clipBTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: TransProUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn mirrorUvPro(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

@fragment
fn fs_trans_pro(in: VertexOut) -> @location(0) vec4<f32> {
  let p = clamp(u.progress, 0.0, 1.0);
  let m = i32(round(u.mode));
  let cA = textureSampleLevel(clipATex, samp, in.uv, 0.0);
  let cB = textureSampleLevel(clipBTex, samp, in.uv, 0.0);
  if (m == 0) {
    let lA = pow(max(cA.rgb, vec3<f32>(0.0)), vec3<f32>(2.2));
    let lB = pow(max(cB.rgb, vec3<f32>(0.0)), vec3<f32>(2.2));
    return vec4<f32>(pow(mix(lA, lB, smoothstep(0.0, 1.0, p)), vec3<f32>(1.0 / 2.2)), 1.0);
  }
  if (m == 1) {
    return vec4<f32>(clamp(cA.rgb * clamp(2.0 * (1.0 - p), 0.0, 1.0) + cB.rgb * clamp(2.0 * p, 0.0, 1.0), vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
  }
  if (m == 2) {
    let lumaB = dot(cB.rgb, vec3<f32>(0.2126, 0.7152, 0.0722));
    let f = clamp(u.feather, 0.02, 0.4);
    let thr = (1.0 - p) * (1.0 + 2.0 * f) - f;
    return mix(cA, cB, smoothstep(thr - f, thr + f, lumaB));
  }
  let asp = max(0.2, u.aspect);
  let d = vec2<f32>((in.uv.x - 0.5) * asp, in.uv.y - 0.5);
  if (m == 3) {
    let k = clamp(u.paramA, -2.5, 2.5) * sin(3.14159265 * p);
    let sc = 1.0 + k * dot(d, d);
    let uvO = mirrorUvPro(vec2<f32>(0.5) + vec2<f32>(d.x / asp, d.y) * sc);
    return mix(textureSampleLevel(clipATex, samp, uvO, 0.0), textureSampleLevel(clipBTex, samp, uvO, 0.0), smoothstep(0.35, 0.65, p));
  }
  if (m == 4) {
    let r = max(0.0001, length(d));
    let lnR = log(r);
    let th = atan2(d.y, d.x);
    let zr = clamp(u.paramA, 0.2, 3.0);
    let tr = clamp(u.paramB, -4.0, 4.0);
    let rA = exp(lnR - zr * p); let tA = th + tr * p;
    let rB = exp(lnR - zr * (p - 1.0)); let tB = th + tr * (p - 1.0);
    let uvA = mirrorUvPro(vec2<f32>(0.5 + (rA * cos(tA)) / asp, 0.5 + rA * sin(tA)));
    let uvB = mirrorUvPro(vec2<f32>(0.5 + (rB * cos(tB)) / asp, 0.5 + rB * sin(tB)));
    return mix(textureSampleLevel(clipATex, samp, uvA, 0.0), textureSampleLevel(clipBTex, samp, uvB, 0.0), smoothstep(0.35, 0.65, p));
  }
  let env = sin(3.14159265 * p);
  let r = max(0.0001, length(d));
  let disp = 0.045 * env * sin(18.0 * r - 10.0 * p) * exp(-2.2 * r);
  let uvR = mirrorUvPro(in.uv + vec2<f32>(disp * (d.x / (r * asp)), disp * (d.y / r)));
  return mix(textureSampleLevel(clipATex, samp, uvR, 0.0), textureSampleLevel(clipBTex, samp, uvR, 0.0), smoothstep(0.0, 1.0, p));
}
`;
