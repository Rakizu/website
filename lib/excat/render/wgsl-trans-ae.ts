// SPDX-License-Identifier: MIT

import { EXCAT_QUAD_VERTEX_WGSL } from './wgsl-shaders';

/** Dual-clip WebGPU shader for AE CC Light Wipe, CC Scale Wipe, CC Jaws, Shutter, Iris, Band Slide, Card Wipe 3D & Twister. */
export const EXCAT_TRANS_AE_WGSL = /* wgsl */ `
struct TransAeUniforms {
  progress: f32,
  mode: f32,     // 0:LightWipe, 1:ScaleWipe, 2:Jaws, 3:IrisRound, 4:IrisDiamond, 5:BandSlide, 6:CardWipe3D, 7:Twister3D
  aspect: f32,
  feather: f32,
  angleRad: f32,
  paramN: f32,   // teeth / bands / cols
  paramM: f32,   // rows
  glowInt: f32,
};

@group(0) @binding(0) var samp: sampler;
@group(0) @binding(1) var clipATex: texture_2d<f32>;
@group(0) @binding(2) var clipBTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: TransAeUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn mirrorUvAe(uv: vec2<f32>) -> vec2<f32> {
  let mx = uv.x - 2.0 * floor(uv.x * 0.5);
  let my = uv.y - 2.0 * floor(uv.y * 0.5);
  return vec2<f32>(1.0 - abs(mx - 1.0), 1.0 - abs(my - 1.0));
}

@fragment
fn fs_trans_ae(in: VertexOut) -> @location(0) vec4<f32> {
  let p = clamp(u.progress, 0.0, 1.0);
  let m = i32(round(u.mode));
  let f = clamp(u.feather, 0.005, 0.4);
  let asp = max(0.2, u.aspect);
  let ax = (in.uv.x - 0.5) * asp;
  let ay = in.uv.y - 0.5;
  let cA = textureSampleLevel(clipATex, samp, in.uv, 0.0);
  let cB = textureSampleLevel(clipBTex, samp, in.uv, 0.0);

  if (m == 1) {
    let nx = cos(u.angleRad); let ny = sin(u.angleRad);
    let s = (in.uv.x - 0.5) * nx + (in.uv.y - 0.5) * ny + 0.5;
    let s0 = 1.0 - p;
    if (s >= s0) { return cB; }
    let stretch = 1.0 + 6.0 * sin(3.14159265 * p);
    let back = (1.0 - 1.0 / max(1.0, stretch)) * max(0.0, s0 - s);
    return textureSampleLevel(clipATex, samp, mirrorUvAe(in.uv - vec2<f32>(back * nx, back * ny)), 0.0);
  }
  if (m == 5) {
    let bands = clamp(u.paramN, 2.0, 16.0);
    let bi = floor(in.uv.y * bands);
    let dir = select(-1.0, 1.0, i32(bi) % 2 == 0);
    let su = in.uv.x + dir * p;
    let showB = su < 0.0 || su > 1.0;
    let uvS = mirrorUvAe(vec2<f32>(select(su, su - dir, showB), in.uv.y));
    return select(textureSampleLevel(clipATex, samp, uvS, 0.0), textureSampleLevel(clipBTex, samp, uvS, 0.0), showB);
  }
  if (m == 6) {
    let cols = clamp(round(u.paramN), 1.0, 12.0);
    let rows = clamp(round(u.paramM), 1.0, 10.0);
    let ci = min(cols - 1.0, floor(in.uv.x * cols));
    let ri = min(rows - 1.0, floor(in.uv.y * rows));
    let diag = (ci + ri) / max(1.0, cols + rows - 2.0);
    let lp = clamp(p * 1.45 - 0.45 * diag, 0.0, 1.0);
    let th = 3.14159265 * smoothstep(0.0, 1.0, lp);
    let lx = (in.uv.x * cols - ci) * 2.0 - 1.0;
    let ly = (in.uv.y * rows - ri) * 2.0 - 1.0;
    let denom = cos(th) + (lx * sin(th)) / 2.2;
    if (abs(cos(th)) < 0.02 || abs(denom) < 0.05) { return vec4<f32>(0.05, 0.05, 0.06, 1.0); }
    let cardX = lx / denom;
    let cardY = ly * (1.0 - (cardX * sin(th)) / 2.2);
    if (abs(cardX) > 1.0 || abs(cardY) > 1.0) { return vec4<f32>(0.05, 0.05, 0.06, 1.0); }
    let mappedX = select(-cardX, cardX, cos(th) >= 0.0);
    let uvC = mirrorUvAe(vec2<f32>((ci + (mappedX + 1.0) * 0.5) / cols, (ri + (cardY + 1.0) * 0.5) / rows));
    return select(textureSampleLevel(clipBTex, samp, uvC, 0.0), textureSampleLevel(clipATex, samp, uvC, 0.0), cos(th) >= 0.0);
  }
  var dist = 0.0; var maxD = 1.0;
  if (m == 3) { dist = length(vec2<f32>(ax, ay)); maxD = length(vec2<f32>(0.5 * asp, 0.5)); }
  else if (m == 4) { dist = abs(ax) + abs(ay); maxD = 0.5 * asp + 0.5; }
  else if (m == 2) { let nt = clamp(u.paramN, 3.0, 20.0); dist = abs(ay) + 0.12 * (1.0 - 2.0 * abs(fract(in.uv.x * nt) - 0.5)); maxD = 0.62; }
  else { let nx = cos(u.angleRad); let ny = sin(u.angleRad); let sp = 0.5 * (abs(nx) + abs(ny)); dist = (in.uv.x - 0.5) * nx + (in.uv.y - 0.5) * ny + sp; maxD = 2.0 * sp; }
  let thr = p * (maxD + 2.0 * f) - f;
  let alpha = 1.0 - smoothstep(thr - f, thr + f, dist);
  var outCol = mix(cA, cB, alpha);
  if (m == 0) {
    let nd = dist / max(0.0001, maxD) - p;
    let g = clamp(u.glowInt, 0.0, 2.0) * sin(3.14159265 * p) * exp(-(nd * nd) / 0.0072);
    outCol = vec4<f32>(clamp(outCol.rgb + vec3<f32>(1.0, 0.9, 0.75) * g, vec3<f32>(0.0), vec3<f32>(1.0)), 1.0);
  }
  return outCol;
}
`;
