// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from '../wgsl-shaders';

/** Shared TransitionUniforms (48B aligned), bindings, SDF & noise helpers for dual-clip transitions. */
export const EXCAT_TRANS_COMMON_WGSL = /* wgsl */ `
struct TransitionUniforms {
  mode: f32, p: f32, e: f32, aspect: f32,
  p0: f32, p1: f32, p2: f32, p3: f32,
  lod: f32, pad0: f32, pad1: f32, pad2: f32,
};

@group(0) @binding(0) var srcSamp: sampler;
@group(0) @binding(1) var texA: texture_2d<f32>;
@group(0) @binding(2) var texB: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: TransitionUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn mirrorUvTr(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

fn getA(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(texA, srcSamp, mirrorUvTr(uv), 0.0); }
fn getB(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(texB, srcSamp, mirrorUvTr(uv), 0.0); }
fn s2linTr(c: vec3<f32>) -> vec3<f32> { return pow(max(c, vec3<f32>(0.0)), vec3<f32>(2.2)); }
fn lin2sTr(c: vec3<f32>) -> vec3<f32> { return pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.2)); }
fn lodTapHalf() -> i32 { return select(select(2, 4, i32(round(u.lod)) == 1), 6, i32(round(u.lod)) >= 2); }
fn hash2Tr(p: vec2<f32>) -> f32 { return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453123); }

fn vnoiseTr(p: vec3<f32>) -> f32 {
  let i = floor(p); let f = fract(p);
  let s = f * f * (3.0 - 2.0 * f);
  let n0 = mix(mix(hash2Tr(i.xy + vec2<f32>(i.z)), hash2Tr(i.xy + vec2<f32>(1.0 + i.z, i.z)), s.x), mix(hash2Tr(i.xy + vec2<f32>(i.z, 1.0)), hash2Tr(i.xy + vec2<f32>(1.0 + i.z, 1.0)), s.x), s.y);
  let n1 = mix(mix(hash2Tr(i.xy + vec2<f32>(i.z + 1.0)), hash2Tr(i.xy + vec2<f32>(2.0 + i.z, i.z + 1.0)), s.x), mix(hash2Tr(i.xy + vec2<f32>(i.z + 1.0, 1.0)), hash2Tr(i.xy + vec2<f32>(2.0 + i.z, 1.0)), s.x), s.y);
  return mix(n0, n1, s.z) * 2.0 - 1.0;
}

fn fbmTr(p: vec3<f32>) -> f32 { return vnoiseTr(p) * 0.55 + vnoiseTr(p * 2.03 + vec3<f32>(1.7, 3.1, 0.9)) * 0.3; }

fn evalSdfDistTr(sub: i32, uv: vec2<f32>, aspect: f32, e: f32, p2: f32, p3: f32) -> vec2<f32> {
  let ax = (uv.x - 0.5) * aspect; let ay = uv.y - 0.5;
  let diagMax = length(vec2<f32>(0.5 * aspect, 0.5));
  if (sub == 1) { return vec2<f32>(length(vec2<f32>(ax, ay)), diagMax); }
  if (sub == 2) { return vec2<f32>(abs(ax) + abs(ay), 0.5 * aspect + 0.5); }
  if (sub == 3) { return vec2<f32>(min(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5); }
  if (sub == 4) { let s = abs(select(uv.x - 0.5, uv.y - 0.5, p3 > 0.5)); return vec2<f32>(select(s, 0.5 - s, p2 > 0.5), 0.5); }
  if (sub == 5) { let st = max(3.0, p2); return vec2<f32>(fract(select(uv.x, uv.y, p3 > 0.5) * st), 1.0); }
  if (sub == 6) { return vec2<f32>(fract((atan2(ax, -ay) + 6.283185) / 6.283185), 1.0); }
  if (sub == 8) {
    let blades = max(4, i32(round(p2))); let spin = 0.45 * e; var m = 0.0;
    for (var k: i32 = 0; k < 12; k = k + 1) {
      if (k >= blades) { break; }
      let a = (6.2831853 * f32(k)) / f32(blades) + spin;
      m = max(m, ax * cos(a) + ay * sin(a));
    }
    return vec2<f32>(m, diagMax);
  }
  if (sub == 9 || sub == 10) {
    let r = length(vec2<f32>(ax, ay)); let th = atan2(ay, ax);
    let modK = select(1.0 - 0.25 * sin(th), 1.0 - 0.28 * cos(5.0 * th), sub == 10);
    return vec2<f32>(r * max(0.5, modK), diagMax * 1.1);
  }
  if (sub == 11) {
    let teeth = max(2.0, round(p2));
    let tri = 1.0 - 2.0 * abs(uv.x * teeth - floor(uv.x * teeth) - 0.5);
    return vec2<f32>(abs(uv.y - 0.5) + 0.12 * tri, 0.62);
  }
  let th = p2 * 0.01745329; let nx = cos(th); let ny = sin(th);
  let span = 0.5 * (abs(nx) + abs(ny));
  return vec2<f32>((uv.x - 0.5) * nx + (uv.y - 0.5) * ny + span, 2.0 * span);
}
`;
