// SPDX-License-Identifier: MIT

import { EXCAT_TRANS_COMMON_WGSL } from './wgsl-trans-common';

/** Geometry, 3D Cube/Flip/PageCurl/Twister, Band Slide, Scale Wipe, Voronoi Shatter, SDF Wipes, Glitch & Morph WGSL. */
export const EXCAT_TRANS_GEOM_3D_WGSL = /* wgsl */ `
${EXCAT_TRANS_COMMON_WGSL}

@fragment
fn fs_trans_geom3d(in: VertexOut) -> @location(0) vec4<f32> {
  let m = i32(round(u.mode));
  let uv = in.uv;
  let cA = getA(uv); let cB = getB(uv);

  if (m == 1) {
    let uz = 0.6 * (0.5 - abs(0.5 - u.e));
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
    let d = uv.x * 0.8 + uv.y * 0.6 - (u.e * 1.45 - 0.15);
    if (d > 0.14) { return vec4<f32>(cB.rgb * clamp((d - 0.14) * 4.0 + 0.55, 0.45, 1.0), 1.0); }
    if (d > 0.0) {
      let theta = asin(clamp(d / 0.14, -1.0, 1.0));
      let cuv = uv - vec2<f32>(0.8, 0.6) * ((3.14159265 - theta) * 0.14);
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
    let delay = ((cell.x + cell.y) / max(1.0, cols + rows - 2.0)) * max(0.0, u.p2);
    let lp = clamp((u.e - delay) / max(0.2, 1.0 - max(0.0, u.p2)), 0.0, 1.0);
    let cw = abs(cos(lp * 3.14159265));
    if (cw < 0.03) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    let mx = (luv.x - 0.5) / cw + 0.5;
    if (mx < 0.0 || mx > 1.0) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    let fuv = (cell + vec2<f32>(select(mx, 1.0 - mx, lp >= 0.5), luv.y)) / vec2<f32>(cols, rows);
    return select(getA(fuv), getB(fuv), lp >= 0.5);
  }
  if (m == 4) {
    let dm = evalSdfDistTr(i32(round(u.p0)), uv, u.aspect, u.e, u.p2, u.p3);
    let f = max(0.008, u.p1);
    let thresh = u.e * (dm.y + 2.0 * f) - f;
    let rawA = 1.0 - smoothstep(thresh - f, thresh + f, dm.x);
    let alpha = select(rawA, 1.0 - rawA, u.p3 >= 3.5);
    let mixed = mix(cA, cB, alpha);
    if (i32(round(u.p3)) == 2) {
      let glow = sin(3.14159265 * u.p) * exp(-pow((dm.x / max(1e-4, dm.y) - u.e) / 0.06, 2.0)) * 0.9;
      return vec4<f32>(min(vec3<f32>(1.0), mixed.rgb + vec3<f32>(glow, glow * 0.9, glow * 0.75)), 1.0);
    }
    return mixed;
  }
  if (m == 5) {
    let band = floor(uv.y * 20.0);
    let jit = (hash2Tr(vec2<f32>(band, floor(u.p * 24.0))) - 0.5) * sin(3.14159265 * u.p) * u.p0 * 2.0;
    let sh = max(0.01, u.p1) * sin(3.14159265 * u.p);
    let r = select(getB(uv + vec2<f32>(jit + sh, 0.0)).r, getA(uv + vec2<f32>(jit + sh, 0.0)).r, u.p < 0.5);
    let g = select(getB(uv + vec2<f32>(jit, 0.0)).g, getA(uv + vec2<f32>(jit, 0.0)).g, u.p < 0.5);
    let b = select(getB(uv + vec2<f32>(jit - sh, 0.0)).b, getA(uv + vec2<f32>(jit - sh, 0.0)).b, u.p < 0.5);
    return vec4<f32>(r, g, b, 1.0);
  }
  if (m == 6) {
    let d = uv - vec2<f32>(0.5); let r = length(vec2<f32>(d.x * u.aspect, d.y));
    let disp = sin(r * u.p0 - u.p * 14.0) * sin(3.14159265 * u.p) * 0.04;
    return mix(getA(uv + normalize(d + vec2<f32>(1e-5)) * disp), getB(uv + normalize(d + vec2<f32>(1e-5)) * disp), u.e);
  }
  if (m == 7) {
    let tx = 0.004;
    let gA = vec2<f32>(dot(getA(uv + vec2<f32>(tx, 0.0)).rgb - getA(uv - vec2<f32>(tx, 0.0)).rgb, vec3<f32>(0.33)), dot(getA(uv + vec2<f32>(0.0, tx)).rgb - getA(uv - vec2<f32>(0.0, tx)).rgb, vec3<f32>(0.33)));
    let gB = vec2<f32>(dot(getB(uv + vec2<f32>(tx, 0.0)).rgb - getB(uv - vec2<f32>(tx, 0.0)).rgb, vec3<f32>(0.33)), dot(getB(uv + vec2<f32>(0.0, tx)).rgb - getB(uv - vec2<f32>(0.0, tx)).rgb, vec3<f32>(0.33)));
    let flow = ((gB - gA) + (uv - vec2<f32>(0.5)) * 0.25) * 0.28 * sin(3.14159265 * u.e);
    return mix(getA(uv + flow), getB(uv - flow), u.e);
  }
  if (m == 9) {
    let bIdx = floor(clamp(uv.y, 0.0, 0.9999) * max(2.0, round(u.p0)));
    let dir = select(-1.0, 1.0, (i32(bIdx) % 2) == 0);
    let su = uv.x + dir * u.e; let showB = su < 0.0 || su > 1.0;
    return select(getA(vec2<f32>(su, uv.y)), getB(vec2<f32>(su - dir, uv.y)), showB);
  }
  if (m == 10) {
    let nx = cos(u.p0); let ny = sin(u.p0);
    let s = (uv.x - 0.5) * nx + (uv.y - 0.5) * ny + 0.5; let s0 = 1.0 - u.e;
    if (s >= s0) { return cB; }
    let back = (1.0 - 1.0 / (1.0 + max(1.0, u.p1) * sin(3.14159265 * u.e))) * max(0.0, s0 - s);
    return getA(uv - vec2<f32>(nx, ny) * back);
  }
  if (m == 11) {
    let theta = 3.14159265 * clamp(u.e * 1.6 - uv.y * 0.6, 0.0, 1.0);
    let ct = cos(theta); let denom = ct + ((uv.x * 2.0 - 1.0) * sin(theta)) / 2.4;
    if (abs(ct) < 0.02 || abs(denom) < 0.05) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    let cx = (uv.x * 2.0 - 1.0) / denom;
    if (abs(cx) > 1.0) { return vec4<f32>(0.05, 0.05, 0.07, 1.0); }
    return select(getB(vec2<f32>((-cx + 1.0) * 0.5, uv.y)), getA(vec2<f32>((cx + 1.0) * 0.5, uv.y)), ct >= 0.0);
  }
  if (m == 12) {
    let cid = floor(vec2<f32>(uv.x * max(2.0, u.p0), uv.y * max(2.0, u.p1)));
    let h = hash2Tr(cid + vec2<f32>(11.0, 23.0));
    let drop = max(0.0, u.e * 1.4 - h * 0.4);
    let sy = uv.y - drop * drop * 1.1;
    if (drop > 0.65 || sy < 0.0 || sy > 1.0) { return cB; }
    return getA(vec2<f32>(uv.x + (h - 0.5) * drop * 0.25, sy));
  }
  if (m == 13) {
    let env = u.p0 * sin(3.14159265 * u.p);
    let nv = vec2<f32>(fbmTr(vec3<f32>(uv * 4.0, u.p * 2.0)), fbmTr(vec3<f32>(uv * 4.0 + vec2<f32>(3.1, 1.7), u.p * 2.0))) * env;
    let mixT = select(u.e, 1.0 - u.e, u.p1 > 0.5);
    return mix(getA(uv + nv), getB(uv - nv), mixT);
  }
  let cells = max(4.0, round(48.0 - 38.0 * sin(3.14159265 * u.p)));
  let cid = floor(uv * cells);
  return select(getA((cid + vec2<f32>(0.5)) / cells), getB((cid + vec2<f32>(0.5)) / cells), u.e > hash2Tr(cid));
}
`;
