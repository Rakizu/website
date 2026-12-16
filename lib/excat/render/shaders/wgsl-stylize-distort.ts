// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from '../wgsl-shaders';

/** Stylize, Curve 1D LUT, Parameterized Mask, Crop, Wipe, Dip & YCbCr Chroma Key WGSL. */
export const EXCAT_STYLIZE_DISTORT_WGSL = /* wgsl */ `
struct StylizeUniforms {
  mode: f32, p0: f32, p1: f32, p2: f32,
  p3: f32, p4: f32, p5: f32, p6: f32,
  p7: f32, texelX: f32, texelY: f32, timeSec: f32,
  aspect: f32, pad0: f32, pad1: f32, pad2: f32,
};

@group(0) @binding(0) var srcSamp: sampler;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var curveTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: StylizeUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn sampSafe(uv: vec2<f32>) -> vec4<f32> { return textureSampleLevel(srcTex, srcSamp, clamp(uv, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0); }

@fragment
fn fs_stylize_main(in: VertexOut) -> @location(0) vec4<f32> {
  let mode = i32(round(u.mode));
  let base = sampSafe(in.uv);
  if (mode == 1) {
    let amt = clamp(u.p0, 0.0, 1.0);
    let r = textureSampleLevel(curveTex, srcSamp, vec2<f32>(clamp(base.r, 0.0, 1.0), 0.5), 0.0).r;
    let g = textureSampleLevel(curveTex, srcSamp, vec2<f32>(clamp(base.g, 0.0, 1.0), 0.5), 0.0).g;
    let b = textureSampleLevel(curveTex, srcSamp, vec2<f32>(clamp(base.b, 0.0, 1.0), 0.5), 0.0).b;
    return vec4<f32>(mix(base.rgb, vec3<f32>(r, g, b), amt), base.a);
  }
  if (mode == 2) {
    let cell = max(4.0, 14.0 - u.p0 * 8.0);
    let pix = in.uv / max(vec2<f32>(u.texelX, u.texelY), vec2<f32>(1e-5));
    let local = fract(pix / cell) - vec2<f32>(0.5);
    let luma = dot(base.rgb, vec3<f32>(0.299, 0.587, 0.114));
    let dotMask = 1.0 - smoothstep(luma * 0.65 - 0.08, luma * 0.65 + 0.08, length(local));
    return vec4<f32>(mix(base.rgb * 0.25, base.rgb * 1.15, dotMask), base.a);
  }
  if (mode == 3) {
    let c1 = sampSafe(in.uv + vec2<f32>(u.texelX, u.texelY)).rgb;
    let c0 = sampSafe(in.uv - vec2<f32>(u.texelX, u.texelY)).rgb;
    let edge = length(c1 - c0);
    if (u.p1 > 0.5) {
      let glow = vec3<f32>(0.0, 0.85, 0.95) * smoothstep(0.08, 0.45, edge) * clamp(u.p0, 0.0, 2.0);
      return vec4<f32>(clamp(base.rgb * 0.45 + glow, vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
    }
    let emb = clamp(vec3<f32>(0.5) + (c1 - c0) * (1.2 + u.p0 * 2.5), vec3<f32>(0.0), vec3<f32>(1.0));
    return vec4<f32>(mix(base.rgb, emb, clamp(u.p0, 0.0, 1.0)), base.a);
  }
  if (mode == 4) {
    if (u.p1 > 0.5) {
      let l = dot(base.rgb, vec3<f32>(0.299, 0.587, 0.114));
      let hot = mix(vec3<f32>(0.1, 0.05, 0.45), vec3<f32>(1.0, 0.85, 0.15), l);
      return vec4<f32>(mix(base.rgb, hot, clamp(u.p0, 0.0, 1.0)), base.a);
    }
    let lvls = max(3.0, 12.0 - u.p0 * 8.0);
    return vec4<f32>(floor(base.rgb * lvls) / lvls, base.a);
  }
  if (mode == 5) {
    let n = fract(sin(dot(in.uv * 400.0 + vec2<f32>(u.timeSec * 37.0, u.timeSec * 19.0), vec2<f32>(12.9898, 78.233))) * 43758.5453) - 0.5;
    return vec4<f32>(clamp(base.rgb + vec3<f32>(n * clamp(u.p0, 0.0, 0.6)), vec3<f32>(0.0), vec3<f32>(1.0)), base.a);
  }
  if (mode == 6) {
    let mKind = i32(round(u.p0));
    let center = vec2<f32>(u.p1, u.p2);
    let feather = max(0.005, u.p5);
    let d = in.uv - center;
    let rad = u.p6;
    let cr = cos(rad); let sr = sin(rad);
    let ruv = vec2<f32>(d.x * cr + d.y * sr, -d.x * sr + d.y * cr);
    var mAlpha = 1.0;
    if (mKind == 1) {
      let halfSize = max(vec2<f32>(0.02), vec2<f32>(u.p3, u.p4) * 0.5);
      let q = max(abs(ruv) - halfSize, vec2<f32>(0.0));
      mAlpha = 1.0 - smoothstep(0.0, feather, length(q));
    } else if (mKind == 2) {
      let dist = length(vec2<f32>(ruv.x * u.aspect, ruv.y));
      mAlpha = 1.0 - smoothstep(max(0.02, u.p3) - feather, max(0.02, u.p3) + feather, dist);
    } else {
      mAlpha = smoothstep(-feather, feather, ruv.y);
    }
    if (u.p7 > 0.5) { mAlpha = 1.0 - mAlpha; }
    return vec4<f32>(base.rgb, base.a * clamp(mAlpha, 0.0, 1.0));
  }
  if (mode == 7) {
    let inCrop = in.uv.x >= u.p0 && in.uv.x <= u.p2 && in.uv.y >= u.p1 && in.uv.y <= u.p3 && in.uv.x >= u.p4;
    if (!inCrop) { return vec4<f32>(0.0); }
    let dipAmt = clamp(u.p5, 0.0, 1.0);
    let dipCol = select(vec3<f32>(0.0), vec3<f32>(1.0), u.p6 > 0.5);
    return vec4<f32>(mix(base.rgb, dipCol, dipAmt), base.a);
  }
  if (mode == 8) {
    let keyCb = 0.5 - 0.168736 * u.p4 - 0.331264 * u.p5 + 0.5 * u.p6;
    let keyCr = 0.5 + 0.5 * u.p4 - 0.418688 * u.p5 - 0.081312 * u.p6;
    let pCb = 0.5 - 0.168736 * base.r - 0.331264 * base.g + 0.5 * base.b;
    let pCr = 0.5 + 0.5 * base.r - 0.418688 * base.g - 0.081312 * base.b;
    let dist = length(vec2<f32>(pCb - keyCb, pCr - keyCr));
    let alpha = smoothstep(max(0.02, u.p0 * 0.55), max(0.04, u.p0 * 0.55 + max(0.02, u.p1 * 0.35)), dist);
    let gClamp = min(base.g, mix(base.g, (base.r + base.b) * 0.5, clamp(u.p2, 0.0, 1.0)));
    return vec4<f32>(base.r, gClamp, base.b, base.a * alpha);
  }
  return base;
}
`;
