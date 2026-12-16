// SPDX-License-Identifier: MIT

import { EXCAT_TRANS_COMMON_WGSL } from './wgsl-trans-common';

/** Dissolve, Dip/CRT, Directional Blur, Slide/Whip Pan, Zoom/Spin, Chromatic, Mobius & Film Roll WGSL. */
export const EXCAT_TRANS_OPTICS_MOTION_WGSL = /* wgsl */ `
${EXCAT_TRANS_COMMON_WGSL}

@fragment
fn fs_trans_optics(in: VertexOut) -> @location(0) vec4<f32> {
  let m = i32(round(u.mode));
  let uv = in.uv;
  let cA = getA(uv);
  let cB = getB(uv);

  if (m == 0) { return mix(cA, cB, u.e); }
  if (m == 1) { return vec4<f32>(lin2sTr(mix(s2linTr(cA.rgb), s2linTr(cB.rgb), u.e)), 1.0); }
  if (m == 2) {
    let fA = min(1.0, (1.0 - u.p) * 2.0); let fB = min(1.0, u.p * 2.0);
    return vec4<f32>(min(vec3<f32>(1.0), cA.rgb * fA + cB.rgb * fB), 1.0);
  }
  if (m == 3) {
    let lB = dot(cB.rgb, vec3<f32>(0.2126, 0.7152, 0.0722));
    let f = max(0.02, u.p0);
    return mix(cA, cB, smoothstep(clamp(lB * (1.0 - f), 0.0, 1.0), clamp(lB + f, 0.0, 1.0), u.e * (1.0 + f)));
  }
  if (m == 4) {
    let lA = dot(cA.rgb, vec3<f32>(0.2126, 0.7152, 0.0722));
    let f = max(0.02, u.p0);
    return mix(cA, cB, smoothstep(u.e - f, u.e + f, 1.0 - lA));
  }
  if (m == 5 || m == 6) {
    let d = (u.p - 0.5) / 0.2;
    let env = exp(-0.5 * d * d);
    let base = select(cA.rgb, cB.rgb, u.p >= 0.5);
    if (m == 5) { return vec4<f32>(base * max(0.0, 1.0 - env), 1.0); }
    return vec4<f32>(min(vec3<f32>(1.0), mix(cA.rgb, cB.rgb, smoothstep(0.35, 0.65, u.p)) + vec3<f32>(env)), 1.0);
  }
  if (m == 7) {
    let half = u.p < 0.5;
    let q = select((1.0 - u.p) * 2.0, u.p * 2.0, half);
    let sy = max(0.012, 1.0 - min(1.0, q / 0.75) * 0.988);
    let sx = select(1.0, max(0.015, 1.0 - ((q - 0.68) / 0.32) * 0.985), q > 0.68);
    let suv = (uv - vec2<f32>(0.5)) / vec2<f32>(sx, sy) + vec2<f32>(0.5);
    let beam = select(0.0, exp(-((uv.y - 0.5)*(uv.y - 0.5)/(2.0*sy*sy*0.35) + (uv.x - 0.5)*(uv.x - 0.5)/(2.0*sx*sx*0.4))) * sin(3.14159 * min(1.0, q)), q > 0.35);
    if (suv.x < 0.0 || suv.x > 1.0 || suv.y < 0.0 || suv.y > 1.0) { return vec4<f32>(vec3<f32>(beam * 0.85), 1.0); }
    let s = select(getB(suv).rgb, getA(suv).rgb, half);
    return vec4<f32>(min(vec3<f32>(1.0), s + vec3<f32>(beam * 0.9)), 1.0);
  }
  if (m == 8) {
    let sp = 0.035 * sin(3.14159265 * u.p);
    let dir = vec2<f32>(cos(u.p0), sin(u.p0)) * sp;
    let rH = lodTapHalf();
    var accA = vec3<f32>(0.0); var accB = vec3<f32>(0.0); var cnt = 0.0;
    for (var i: i32 = -6; i <= 6; i = i + 1) {
      if (abs(i) > rH) { continue; }
      let t = f32(i) / max(1.0, f32(rH));
      accA = accA + getA(uv + dir * t).rgb; accB = accB + getB(uv + dir * t).rgb; cnt = cnt + 1.0;
    }
    return vec4<f32>(mix(accA, accB, u.e) / max(cnt, 1.0), 1.0);
  }
  if (m == 9) {
    let isH = u.p0 < 0.5;
    let dir = u.p1;
    let coord = select(uv.y, uv.x, isH) + dir * u.e;
    let showB = coord < 0.0 || coord > 1.0;
    let sc = select(coord, coord - dir, showB);
    let suv = select(vec2<f32>(uv.x, sc), vec2<f32>(sc, uv.y), isH);
    if (u.p2 < 0.5) { return select(getA(suv), getB(suv), showB); }
    let blur = 0.055 * sin(3.14159265 * u.p);
    let bDir = select(vec2<f32>(0.0, blur), vec2<f32>(blur, 0.0), isH);
    let rH = lodTapHalf();
    var acc = vec3<f32>(0.0); var cnt = 0.0;
    for (var i: i32 = -6; i <= 6; i = i + 1) {
      if (abs(i) > rH) { continue; }
      let t = f32(i) / max(1.0, f32(rH));
      acc = acc + select(getA(suv + bDir * t).rgb, getB(suv + bDir * t).rgb, showB);
      cnt = cnt + 1.0;
    }
    return vec4<f32>(acc / max(cnt, 1.0), 1.0);
  }
  if (m == 10 || m == 11) {
    let zOut = u.p0 > 0.5;
    let kZ = max(0.5, u.p1);
    let sA = select(exp(kZ * u.e), exp(-kZ * u.e), zOut);
    let sB = select(exp(-kZ * (1.0 - u.e)), exp(kZ * (1.0 - u.e)), zOut);
    let th = u.p2 * u.e;
    let ct = cos(th); let st = sin(th);
    let d = uv - vec2<f32>(0.5);
    let rot = vec2<f32>(d.x * ct - d.y * st, d.x * st + d.y * ct);
    let uA = rot / sA + vec2<f32>(0.5);
    let uB = rot / sB + vec2<f32>(0.5);
    let mixP = smoothstep(0.35, 0.65, u.p);
    if (m == 11) {
      let sh = max(0.025, u.p2) * sin(3.14159265 * u.p) * length(d);
      let rC = mix(getA(uA + vec2<f32>(sh, 0.0)).r, getB(uB + vec2<f32>(sh, 0.0)).r, mixP);
      let gC = mix(getA(uA).g, getB(uB).g, mixP);
      let bC = mix(getA(uA - vec2<f32>(sh, 0.0)).b, getB(uB - vec2<f32>(sh, 0.0)).b, mixP);
      return vec4<f32>(rC, gC, bC, 1.0);
    }
    return mix(getA(uA), getB(uB), mixP);
  }
  if (m == 12) {
    let rolls = max(1.0, u.p0);
    let sh = (uv.y + rolls * u.e) % 1.0;
    if (sh > 0.96) { return vec4<f32>(0.0, 0.0, 0.0, 1.0); }
    return select(getA(vec2<f32>(uv.x, sh)), getB(vec2<f32>(uv.x, sh)), u.p >= 0.5);
  }
  if (m == 13) {
    let d = uv - vec2<f32>(0.5);
    let wUv = vec2<f32>(0.5) + d * (1.0 + sin(3.14159265 * u.p) * u.p0 * dot(d, d));
    return mix(getA(wUv), getB(wUv), smoothstep(0.35, 0.65, u.p));
  }
  if (m == 14) {
    let dx = (uv.x - 0.5) * u.aspect; let dy = uv.y - 0.5;
    let r = max(1e-4, length(vec2<f32>(dx, dy))); let lnR = log(r); let th = atan2(dy, dx);
    let spiral = 0.35 * sin(3.14159265 * u.e) * lnR;
    let rA = exp(lnR - u.p1 * u.e); let tA = th + u.p0 * u.e + spiral;
    let rB = exp(lnR - u.p1 * (u.e - 1.0)); let tB = th + u.p0 * (u.e - 1.0) + spiral;
    let uA = vec2<f32>(0.5 + (rA * cos(tA)) / max(0.1, u.aspect), 0.5 + rA * sin(tA));
    let uB = vec2<f32>(0.5 + (rB * cos(tB)) / max(0.1, u.aspect), 0.5 + rB * sin(tB));
    return mix(getA(uA), getB(uB), smoothstep(0.35, 0.65, u.p));
  }
  return mix(cA, cB, u.e);
}
`;
