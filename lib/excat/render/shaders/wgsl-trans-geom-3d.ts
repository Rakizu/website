// SPDX-License-Identifier: MIT

import { EXCAT_TRANS_COMMON_WGSL } from './wgsl-trans-common';

/** Geometry, 3D Cube/Flip/PageCurl, Voronoi Shatter, SDF Wipes, Glitch & Morph Transitions WGSL. */
export const EXCAT_TRANS_GEOM_3D_WGSL = /* wgsl */ `
${EXCAT_TRANS_COMMON_WGSL}

fn hash2Tr(p: vec2<f32>) -> f32 { return fract(sin(dot(p, vec2<f32>(127.1, 311.7))) * 43758.5453123); }

@fragment
fn fs_trans_geom3d(in: VertexOut) -> @location(0) vec4<f32> {
  let m = i32(round(u.mode));
  let uv = in.uv;
  let cA = getA(uv); let cB = getB(uv);

  if (m == 1) {
    let uz = 0.3 * 2.0 * (0.5 - abs(0.5 - u.e));
    let puv = uv * (1.0 + uz) - vec2<f32>(uz * 0.5);
    if (u.e > 0.001 && puv.x >= u.e) {
      let fx = 1.0 - (1.0 - puv.x - (1.0 - u.e)) / max(1e-4, u.e);
      let fy = (puv.y - 0.5) / (1.0 + (1.0 - u.e) * 0.7 * (1.0 - fx - 0.5)) + 0.5;
      if (fx >= 0.0 && fx <= 1.0 && fy >= 0.0 && fy <= 1.0) { return vec4<f32>(getB(vec2<f32>(fx, fy)).rgb * max(0.35, 1.0 - (1.0 - u.e) * 0.55), 1.0); }
    }
    let ax = puv.x / max(1e-4, 1.0 - u.e);
    let ay = (puv.y - 0.5) / (1.0 + u.e * 0.7 * (ax - 0.5)) + 0.5;
    if (ax >= 0.0 && ax <= 1.0 && ay >= 0.0 && ay <= 1.0) { return vec4<f32>(getA(vec2<f32>(ax, ay)).rgb * max(0.35, 1.0 - u.e * 0.55), 1.0); }
    return vec4<f32>(0.05, 0.05, 0.07, 1.0);
  }
  if (m == 2) {
    let amount = u.e * 1.45 - 0.15;
    let d = uv.x * 0.8 + uv.y * 0.6 - amount;
    if (d > 0.14) { return vec4<f32>(cB.rgb * clamp((d - 0.14) * 4.0 + 0.55, 0.45, 1.0), 1.0); }
    if (d > 0.0) {
      let theta = asin(clamp(d / 0.14, -1.0, 1.0));
      let arc = d - (3.14159265 - theta) * 0.14;
      let cuv = uv - vec2<f32>(0.8, 0.6) * (d - arc);
      if (cuv.x >= 0.0 && cuv.x <= 1.0 && cuv.y >= 0.0 && cuv.y <= 1.0) {
        return vec4<f32>(min(vec3<f32>(1.0), getA(cuv).rgb * (0.78 + 0.22 * cos(theta)) + vec3<f32>(0.1 * (1.0 - d / 0.14))), 1.0);
      }
      return cB;
    }
    return vec4<f32>(cA.rgb * select(1.0, 0.65 + abs(d) / 0.06 * 0.35, d > -0.06), 1.0);
  }
  if (m == 3) {
    let cols = max(1.0, u.p0); let rows = max(1.0, u.p1);
    let cell = floor(vec2<f32>(uv.x * cols, uv.y * rows));
    let luv = fract(vec2<f32>(uv.x * cols, uv.y * rows));
    let delay = ((cell.x + cell.y) / max(1.0, cols + rows - 2.0)) * 0.45;
    let lp = clamp((u.e - delay) / 0.55, 0.0, 1.0);
    let cw = abs(cos(lp * 3.14159265));
    if (cw < 0.03) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    let mx = (luv.x - 0.5) / cw + 0.5;
    if (mx < 0.0 || mx > 1.0) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    let fuv = (cell + vec2<f32>(select(mx, 1.0 - mx, lp >= 0.5), luv.y)) / vec2<f32>(cols, rows);
    return select(getA(fuv), getB(fuv), lp >= 0.5);
  }
  if (m == 4) {
    let ax = (uv.x - 0.5) * u.aspect; let ay = uv.y - 0.5;
    let f = max(0.01, u.p1);
    let sub = i32(round(u.p0));
    var dist = 0.0; var maxD = 1.0;
    if (sub == 1) { dist = length(vec2<f32>(ax, ay)); maxD = length(vec2<f32>(0.5 * u.aspect, 0.5)); }
    else if (sub == 2) { dist = abs(ax) + abs(ay); maxD = 0.5 * u.aspect + 0.5; }
    else if (sub == 3) { dist = min(abs(uv.x - 0.5), abs(uv.y - 0.5)); maxD = 0.5; }
    else if (sub == 4) { let s = abs(select(uv.x - 0.5, uv.y - 0.5, u.p3 > 0.5)); dist = select(s, 0.5 - s, u.p2 > 0.5); maxD = 0.5; }
    else if (sub == 5) { let st = max(3.0, u.p2); let c = select(uv.x, uv.y, u.p3 > 0.5); dist = fract(c * st); }
    else if (sub == 6) { dist = fract((atan2(ax, -ay) + 6.283185) / 6.283185); }
    else { let th = u.p2 * 0.01745329; let nx = cos(th); let ny = sin(th); let span = 0.5 * (abs(nx) + abs(ny)); dist = (uv.x - 0.5) * nx + (uv.y - 0.5) * ny + span; maxD = 2.0 * span; }
    let thresh = u.e * (maxD + 2.0 * f) - f;
    let alpha = 1.0 - smoothstep(thresh - f, thresh + f, dist);
    let mixed = mix(cA, cB, alpha);
    if (u.p3 > 1.5) {
      let glow = sin(3.14159265 * u.p) * exp(-pow((dist / max(1e-4, maxD) - u.e) / 0.06, 2.0)) * 0.9;
      return vec4<f32>(min(vec3<f32>(1.0), mixed.rgb + vec3<f32>(glow, glow * 0.9, glow * 0.75)), 1.0);
    }
    return mixed;
  }
  if (m == 5) {
    let band = floor(uv.y * 24.0 + floor(u.p * 12.0));
    let jit = (hash2Tr(vec2<f32>(band, floor(u.p * 10.0))) - 0.5) * sin(3.14159265 * u.p) * 0.14;
    let sh = 0.025 * sin(3.14159265 * u.p);
    let r = select(getB(uv + vec2<f32>(jit + sh, 0.0)).r, getA(uv + vec2<f32>(jit + sh, 0.0)).r, u.p < 0.5);
    let g = select(getB(uv + vec2<f32>(jit, 0.0)).g, getA(uv + vec2<f32>(jit, 0.0)).g, u.p < 0.5);
    let b = select(getB(uv + vec2<f32>(jit - sh, 0.0)).b, getA(uv + vec2<f32>(jit - sh, 0.0)).b, u.p < 0.5);
    return vec4<f32>(r, g, b, 1.0);
  }
  if (m == 6) {
    let d = uv - vec2<f32>(0.5); let r = length(vec2<f32>(d.x * u.aspect, d.y));
    let disp = sin(r * u.p0 - u.p * 14.0) * sin(3.14159265 * u.p) * 0.04;
    let ruv = uv + normalize(d + vec2<f32>(1e-5)) * disp;
    return mix(getA(ruv), getB(ruv), u.e);
  }
  if (m == 7) {
    let tx = 0.004;
    let gA = vec2<f32>(dot(getA(uv + vec2<f32>(tx, 0.0)).rgb - getA(uv - vec2<f32>(tx, 0.0)).rgb, vec3<f32>(0.33)), dot(getA(uv + vec2<f32>(0.0, tx)).rgb - getA(uv - vec2<f32>(0.0, tx)).rgb, vec3<f32>(0.33)));
    let gB = vec2<f32>(dot(getB(uv + vec2<f32>(tx, 0.0)).rgb - getB(uv - vec2<f32>(tx, 0.0)).rgb, vec3<f32>(0.33)), dot(getB(uv + vec2<f32>(0.0, tx)).rgb - getB(uv - vec2<f32>(0.0, tx)).rgb, vec3<f32>(0.33)));
    let flow = ((gB - gA) + (uv - vec2<f32>(0.5)) * 0.25) * 0.28 * sin(3.14159265 * u.e);
    return mix(getA(uv + flow), getB(uv - flow), u.e);
  }
  let cells = max(4.0, round(48.0 - 38.0 * sin(3.14159265 * u.p)));
  let cid = floor(uv * cells);
  let muv = (cid + vec2<f32>(0.5)) / cells;
  return select(getA(muv), getB(muv), u.e > hash2Tr(cid));
}
`;
