// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from '../wgsl-shaders';

/** Shared TransitionUniforms (48B aligned), bindings & WGSL helpers for dual-clip transitions. */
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
`;
