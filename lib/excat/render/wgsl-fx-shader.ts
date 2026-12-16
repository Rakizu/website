// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

// 24 float32 values = 96 bytes aligned uniform struct.
export const EXCAT_FX_LAYER_WGSL = /* wgsl */ `
struct FxUniforms {
  exposure: f32, contrast: f32, saturation: f32, temperature: f32,
  vignette: f32, lutStrength: f32, opacity: f32, chromatic: f32,
  tx: f32, ty: f32, invScale: f32, rotCos: f32,
  rotSin: f32, flipX: f32, flipY: f32, timeSec: f32,
  fitInvX: f32, fitInvY: f32, fB: f32, fLift: f32,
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

fn mirrorUvFx(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

fn hashFbm2(p: vec2<f32>) -> f32 {
  return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453123);
}

fn valueNoiseFbm3D(uv: vec2<f32>, t: f32) -> f32 {
  var acc = 0.0;
  var amp = 0.5;
  var freq = 4.0;
  for (var o: u32 = 0u; o < 3u; o = o + 1u) {
    let p = uv * freq + vec2<f32>(t * 0.7, -t * 0.5);
    let i = floor(p);
    let f = fract(p);
    let u2 = f * f * (3.0 - 2.0 * f);
    let n = mix(mix(hashFbm2(i), hashFbm2(i + vec2<f32>(1.0, 0.0)), u2.x), mix(hashFbm2(i + vec2<f32>(0.0, 1.0)), hashFbm2(i + vec2<f32>(1.0, 1.0)), u2.x), u2.y);
    acc = acc + (n * 2.0 - 1.0) * amp;
    amp = amp * 0.5;
    freq = freq * 2.0;
  }
  return acc;
}

fn sampleSrcFx(uv: vec2<f32>) -> vec4<f32> {
  return textureSampleLevel(srcTex, srcSamp, uv, 0.0);
}

fn transformUvFx(uv: vec2<f32>) -> vec2<f32> {
  let centered = (uv - vec2<f32>(0.5 + u.tx, 0.5 + u.ty)) * u.invScale;
  let invX = select(1.0, u.fitInvX, u.fitInvX > 0.001);
  let invY = select(1.0, u.fitInvY, u.fitInvY > 0.001);
  let rx = (centered.x * u.rotCos + centered.y * u.rotSin) * invX;
  let ry = (-centered.x * u.rotSin + centered.y * u.rotCos) * invY;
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
  if (mode == 12) {
    let amp = clamp(k, 0.0, 1.5) * 0.04;
    let dx = valueNoiseFbm3D(uv, t) * amp;
    let dy = valueNoiseFbm3D(uv + vec2<f32>(0.37, 0.71), t) * amp;
    return vec2<f32>(uv.x + dx, uv.y + dy);
  }
  return uv;
}

@fragment
fn fs_fx_main(in: VertexOut) -> @location(0) vec4<f32> {
  let rawTuv = transformUvFx(in.uv);
  let mode = i32(round(u.fxMode));
  let usesMirror = (u.invScale > 1.005 || mode == 2 || mode == 3 || mode == 4 || mode == 7 || mode == 12);
  let inBounds = usesMirror || (rawTuv.x >= 0.0 && rawTuv.x <= 1.0 && rawTuv.y >= 0.0 && rawTuv.y <= 1.0);
  if (!inBounds) { return vec4<f32>(0.0); }
  let remapped = remapEffectUv(rawTuv, mode, u.fxIntensity, u.timeSec);
  let tuv = select(clamp(remapped, vec2<f32>(0.0), vec2<f32>(1.0)), mirrorUvFx(remapped), usesMirror);
  var base = sampleSrcFx(tuv);

  let chrShift = select(u.chromatic, max(u.chromatic, 0.014 * u.fxIntensity), mode == 1 || mode == 7);
  if (chrShift > 0.0005) {
    let dir = tuv - vec2<f32>(0.5);
    let r2 = dot(dir, dir);
    let offset = dir * max(0.08, r2 * 3.2) * chrShift * 2.0;
    let rC = sampleSrcFx(mirrorUvFx(tuv + offset)).r;
    let bC = sampleSrcFx(mirrorUvFx(tuv - offset)).b;
    base = vec4<f32>(rC, base.g, bC, base.a);
  }

  var rgb = base.rgb * pow(2.0, u.exposure) + vec3<f32>(u.fLift + u.temperature * 0.09, u.fLift, u.fLift - u.temperature * 0.09);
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
