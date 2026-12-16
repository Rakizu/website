// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from '../wgsl-shaders';

/** Optics multi-pass WGSL shader (16 floats = 64B aligned) with LOD 0(5-tap)/1(9-tap)/2(15-tap). */
export const EXCAT_OPTICS_KERNEL_WGSL = /* wgsl */ `
struct OpticsUniforms {
  mode: f32, p0: f32, p1: f32, p2: f32,
  p3: f32, texelX: f32, texelY: f32, lod: f32,
  timeSec: f32, aspect: f32, p4: f32, p5: f32,
  p6: f32, p7: f32, pad0: f32, pad1: f32,
};

@group(0) @binding(0) var srcSamp: sampler;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var<uniform> u: OpticsUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn s2lin(c: vec3<f32>) -> vec3<f32> { return pow(max(c, vec3<f32>(0.0)), vec3<f32>(2.2)); }
fn lin2s(c: vec3<f32>) -> vec3<f32> { return pow(max(c, vec3<f32>(0.0)), vec3<f32>(1.0 / 2.2)); }
fn sampSafe(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0); }

fn lodHalfRadius() -> i32 {
  let l = clamp(i32(round(u.lod)), 0, 2);
  return select(select(2, 4, l == 1), 7, l == 2);
}

@fragment
fn fs_optics_main(in: VertexOut) -> @location(0) vec4<f32> {
  let mode = i32(round(u.mode));
  let base = sampSafe(in.uv);
  let rHalf = lodHalfRadius();
  let stepUv = vec2<f32>(u.texelX, u.texelY);

  if (mode == 1) {
    let rad = clamp(u.p0, 0.0, 24.0);
    var acc = vec4<f32>(0.0);
    var wSum = 0.0;
    let dx = select(stepUv.x, 0.0, u.p1 > 0.5) * rad * 0.5;
    let dy = select(0.0, stepUv.y, u.p1 > 0.5) * rad * 0.5;
    for (var i: i32 = -7; i <= 7; i = i + 1) {
      if (abs(i) > rHalf) { continue; }
      let t = f32(i) / max(1.0, f32(rHalf));
      let w = exp(-t * t * 2.2);
      acc = acc + sampSafe(in.uv + vec2<f32>(dx, dy) * t) * w;
      wSum = wSum + w;
    }
    return acc / max(wSum, 1e-4);
  }
  if (mode == 2) {
    let ang = u.p1;
    let dir = vec2<f32>(cos(ang), sin(ang)) * clamp(u.p0, 0.0, 0.08);
    var acc = vec4<f32>(0.0);
    var cnt = 0.0;
    for (var i: i32 = -7; i <= 7; i = i + 1) {
      if (abs(i) > rHalf) { continue; }
      let t = f32(i) / max(1.0, f32(rHalf));
      acc = acc + sampSafe(in.uv + dir * t);
      cnt = cnt + 1.0;
    }
    return acc / max(cnt, 1.0);
  }
  if (mode == 3) {
    let dv = in.uv - vec2<f32>(0.5);
    let distFactor = select(1.0, smoothstep(0.18, 0.52, abs(in.uv.y - 0.5)), u.p2 > 0.5);
    let str = clamp(u.p0, 0.0, 0.14) * distFactor;
    var acc = vec4<f32>(0.0);
    var cnt = 0.0;
    for (var i: i32 = 0; i <= 14; i = i + 1) {
      if (i > rHalf * 2) { continue; }
      let k = f32(i) / max(1.0, f32(rHalf * 2));
      acc = acc + sampSafe(in.uv - dv * k * str);
      cnt = cnt + 1.0;
    }
    return acc / max(cnt, 1.0);
  }
  if (mode == 4) {
    let amt = clamp(u.p0, 0.0, 2.5);
    let blur4 = (sampSafe(in.uv + vec2<f32>(stepUv.x, 0.0)).rgb + sampSafe(in.uv - vec2<f32>(stepUv.x, 0.0)).rgb +
      sampSafe(in.uv + vec2<f32>(0.0, stepUv.y)).rgb + sampSafe(in.uv - vec2<f32>(0.0, stepUv.y)).rgb) * 0.25;
    let sharp = clamp(base.rgb + (base.rgb - blur4) * amt, vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(sharp, base.a);
  }
  if (mode == 5) {
    let thresh = clamp(u.p0, 0.2, 0.95);
    let amt = clamp(u.p1, 0.0, 2.0);
    var halo = vec3<f32>(0.0);
    var wSum = 0.0;
    for (var i: i32 = -7; i <= 7; i = i + 1) {
      if (abs(i) > rHalf) { continue; }
      let t = f32(i) / max(1.0, f32(rHalf));
      let s0 = s2lin(sampSafe(in.uv + vec2<f32>(t * 0.014, 0.0)).rgb);
      let s1 = s2lin(sampSafe(in.uv + vec2<f32>(0.0, t * 0.014)).rgb);
      let w = exp(-t * t * 1.8);
      halo = halo + (max(vec3<f32>(0.0), s0 - thresh) + max(vec3<f32>(0.0), s1 - thresh)) * 0.5 * w;
      wSum = wSum + w;
    }
    let hCol = (halo / max(wSum, 1e-4)) * vec3<f32>(1.0, 0.25, 0.05) * amt;
    let bLin = s2lin(base.rgb);
    let scr = vec3<f32>(1.0) - (vec3<f32>(1.0) - clamp(bLin, vec3<f32>(0.0), vec3<f32>(1.0))) * (vec3<f32>(1.0) - clamp(hCol, vec3<f32>(0.0), vec3<f32>(1.0)));
    return vec4<f32>(lin2s(scr), base.a);
  }
  if (mode == 6) {
    let thresh = clamp(u.p0, 0.1, 0.9);
    let amt = clamp(u.p1, 0.0, 2.0);
    var glow = vec3<f32>(0.0);
    var wSum = 0.0;
    for (var ix: i32 = -3; ix <= 3; ix = ix + 1) {
      if (abs(ix) > min(rHalf, 3)) { continue; }
      for (var iy: i32 = -3; iy <= 3; iy = iy + 1) {
        if (abs(iy) > min(rHalf, 3)) { continue; }
        let off = vec2<f32>(f32(ix), f32(iy)) * stepUv * 4.0;
        let c = sampSafe(in.uv + off).rgb;
        let luma = dot(c, vec3<f32>(0.2126, 0.7152, 0.0722));
        let knee = max(0.0, luma - thresh) / max(luma, 1e-4);
        let w = exp(-f32(ix * ix + iy * iy) * 0.22);
        glow = glow + c * knee * w;
        wSum = wSum + w;
      }
    }
    return vec4<f32>(clamp(base.rgb + (glow / max(wSum, 1e-4)) * amt, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }
  return base;
}
`;
