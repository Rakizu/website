// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

// 24 float32 values = 96 bytes aligned uniform struct.
export const EXCAT_FX_LAYER_WGSL = /* wgsl */ `
struct FxUniforms {
  exposure: f32, contrast: f32, saturation: f32, temperature: f32,
  vignette: f32, lutStrength: f32, opacity: f32, chromatic: f32,
  tx: f32, ty: f32, invScale: f32, rotCos: f32,
  rotSin: f32, flipX: f32, flipY: f32, timeSec: f32,
  fR: f32, fG: f32, fB: f32, fLift: f32,
  fxMode: f32, fxIntensity: f32, keySim: f32, maskKind: f32,
};

@group(0) @binding(0) var srcSamp: sampler;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var lutTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: FxUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn sampleLut17Fx(rgb: vec3<f32>) -> vec3<f32> {
  let c = clamp(rgb, vec3<f32>(0.0), vec3<f32>(1.0)) * 16.0;
  let b0 = floor(c.b);
  let b1 = min(16.0, b0 + 1.0);
  let fb = c.b - b0;
  let u0 = (b0 * 17.0 + c.r + 0.5) / 289.0;
  let u1 = (b1 * 17.0 + c.r + 0.5) / 289.0;
  let v = (c.g + 0.5) / 17.0;
  return mix(textureSampleLevel(lutTex, srcSamp, vec2<f32>(u0, v), 0.0).rgb, textureSampleLevel(lutTex, srcSamp, vec2<f32>(u1, v), 0.0).rgb, fb);
}

fn transformUvFx(uv: vec2<f32>) -> vec2<f32> {
  let centered = (uv - vec2<f32>(0.5 + u.tx, 0.5 + u.ty)) * u.invScale;
  let rx = centered.x * u.rotCos + centered.y * u.rotSin;
  let ry = -centered.x * u.rotSin + centered.y * u.rotCos;
  return vec2<f32>(rx * u.flipX + 0.5, ry * u.flipY + 0.5);
}

fn remapEffectUv(uv: vec2<f32>, mode: i32, k: f32, t: f32) -> vec2<f32> {
  if (mode == 2) {
    return vec2<f32>(uv.x + sin(uv.y * 40.0 + t * 7.0) * 0.025 * k, uv.y + cos(uv.x * 32.0 + t * 5.0) * 0.012 * k);
  }
  if (mode == 3) {
    let d = uv - vec2<f32>(0.5);
    let r = length(d);
    let seg = 1.0471975;
    var a = atan2(d.y, d.x) % seg;
    if (a < 0.0) { a = a + seg; }
    if (a > seg * 0.5) { a = seg - a; }
    return vec2<f32>(0.5) + vec2<f32>(cos(a + t * 0.35), sin(a + t * 0.35)) * r;
  }
  if (mode == 4) {
    let n = (uv - vec2<f32>(0.5)) * 2.0;
    let r = length(n);
    let f = pow(max(r, 0.0001), 1.0 + k * 0.85) / max(r, 0.0001);
    return vec2<f32>(0.5) + n * f * 0.5;
  }
  if (mode == 5) {
    let cells = max(8.0, 64.0 - k * 52.0);
    return floor(uv * cells) / cells;
  }
  if (mode == 7) {
    let band = floor(uv.y * 28.0 + t * 14.0) % 7.0;
    let tear = select(0.0, sin(uv.y * 120.0 + t * 20.0) * 0.03 * k, band < 1.5);
    return vec2<f32>(uv.x + tear, uv.y);
  }
  if (mode == 11) {
    return fract(uv * 2.0);
  }
  return uv;
}

@fragment
fn fs_fx_main(in: VertexOut) -> @location(0) vec4<f32> {
  let rawTuv = transformUvFx(in.uv);
  let inBounds = rawTuv.x >= 0.0 && rawTuv.x <= 1.0 && rawTuv.y >= 0.0 && rawTuv.y <= 1.0;
  let mode = i32(round(u.fxMode));
  let tuv = clamp(remapEffectUv(rawTuv, mode, u.fxIntensity, u.timeSec), vec2<f32>(0.0), vec2<f32>(1.0));
  var base = textureSampleLevel(srcTex, srcSamp, tuv, 0.0);
  if (!inBounds) { return vec4<f32>(0.0); }

  let chrShift = select(u.chromatic, max(u.chromatic, 0.012 * u.fxIntensity), mode == 1 || mode == 7);
  if (chrShift > 0.0005) {
    let s = vec2<f32>(chrShift, 0.0);
    let rC = textureSampleLevel(srcTex, srcSamp, clamp(tuv + s, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0).r;
    let bC = textureSampleLevel(srcTex, srcSamp, clamp(tuv - s, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0).b;
    base = vec4<f32>(rC, base.g, bC, base.a);
  }

  var rgb = base.rgb * vec3<f32>(u.fR, u.fG, u.fB) * pow(2.0, u.exposure) + vec3<f32>(u.fLift + u.temperature * 0.09, u.fLift, u.fLift - u.temperature * 0.09);
  rgb = (rgb - vec3<f32>(0.5)) * (1.0 + u.contrast * 0.85) + vec3<f32>(0.5);
  let luma = dot(rgb, vec3<f32>(0.299, 0.587, 0.114));
  rgb = mix(vec3<f32>(luma), rgb, 1.0 + u.saturation);

  if (mode == 8) {
    let scan = select(1.0, 0.72, (u32(floor(in.uv.y * 540.0)) % 2u) == 1u);
    rgb = rgb * scan;
  } else if (mode == 9) {
    rgb = mix(rgb, vec3<f32>(1.0) - rgb, u.fxIntensity);
  } else if (mode == 10) {
    rgb = rgb + vec3<f32>(max(0.0, 1.0 - (u.timeSec % 0.5) * 4.0) * 0.45 * u.fxIntensity);
  }
  if (u.lutStrength > 0.001) { rgb = mix(rgb, sampleLut17Fx(rgb), u.lutStrength); }
  if (u.vignette > 0.001) {
    let vig = 1.0 - u.vignette * smoothstep(0.65, 1.15, length((in.uv - vec2<f32>(0.5)) * 1.4142));
    rgb = rgb * vig;
  }

  var maskAlpha = 1.0;
  let mKind = i32(round(u.maskKind));
  if (mKind == 1) {
    let d = abs(in.uv - vec2<f32>(0.5));
    maskAlpha = select(0.0, 1.0, d.x < 0.36 && d.y < 0.36);
  } else if (mKind == 2) {
    maskAlpha = 1.0 - smoothstep(0.32, 0.44, length(in.uv - vec2<f32>(0.5)));
  } else if (mKind == 3) {
    maskAlpha = smoothstep(0.38, 0.62, in.uv.y);
  }
  if (u.keySim > 0.01) {
    let greenness = base.g - max(base.r, base.b);
    maskAlpha = maskAlpha * clamp(1.0 - smoothstep(0.04, 0.04 + u.keySim * 0.45, greenness), 0.0, 1.0);
  }
  return vec4<f32>(clamp(rgb, vec3<f32>(0.0), vec3<f32>(1.0)), base.a * u.opacity * maskAlpha);
}
`;
