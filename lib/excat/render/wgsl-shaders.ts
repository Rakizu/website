// SPDX-License-Identifier: MIT

export const EXCAT_QUAD_VERTEX_WGSL = /* wgsl */ `
struct VertexOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) idx: u32) -> VertexOut {
  var positions = array<vec2<f32>, 4>(
    vec2<f32>(-1.0,  1.0),
    vec2<f32>( 1.0,  1.0),
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 1.0, -1.0)
  );
  var uvs = array<vec2<f32>, 4>(
    vec2<f32>(0.0, 0.0),
    vec2<f32>(1.0, 0.0),
    vec2<f32>(0.0, 1.0),
    vec2<f32>(1.0, 1.0)
  );
  var out: VertexOut;
  out.pos = vec4<f32>(positions[idx], 0.0, 1.0);
  out.uv = uvs[idx];
  return out;
}
`;

export const EXCAT_COLOR_PASS_WGSL = /* wgsl */ `
struct GradeUniforms {
  exposure: f32,
  contrast: f32,
  saturation: f32,
  temperature: f32,
  vignette: f32,
  lutStrength: f32,
  opacity: f32,
  chromatic: f32,
  tx: f32,
  ty: f32,
  invScale: f32,
  rotCos: f32,
  rotSin: f32,
  flipX: f32,
  flipY: f32,
  timeSec: f32,
};

@group(0) @binding(0) var srcSamp: sampler;
@group(0) @binding(1) var srcTex: texture_2d<f32>;
@group(0) @binding(2) var lutTex: texture_2d<f32>;
@group(0) @binding(3) var<uniform> u: GradeUniforms;

${EXCAT_QUAD_VERTEX_WGSL}

fn sampleLut17(rgb: vec3<f32>) -> vec3<f32> {
  let c = clamp(rgb, vec3<f32>(0.0), vec3<f32>(1.0)) * 16.0;
  let b0 = floor(c.b);
  let b1 = min(16.0, b0 + 1.0);
  let fb = c.b - b0;
  let u0 = (b0 * 17.0 + c.r + 0.5) / 289.0;
  let u1 = (b1 * 17.0 + c.r + 0.5) / 289.0;
  let v = (c.g + 0.5) / 17.0;
  let s0 = textureSampleLevel(lutTex, srcSamp, vec2<f32>(u0, v), 0.0).rgb;
  let s1 = textureSampleLevel(lutTex, srcSamp, vec2<f32>(u1, v), 0.0).rgb;
  return mix(s0, s1, fb);
}

fn transformUv(uv: vec2<f32>) -> vec2<f32> {
  let centered = (uv - vec2<f32>(0.5 + u.tx, 0.5 + u.ty)) * u.invScale;
  let rx = centered.x * u.rotCos + centered.y * u.rotSin;
  let ry = -centered.x * u.rotSin + centered.y * u.rotCos;
  return vec2<f32>(rx * u.flipX + 0.5, ry * u.flipY + 0.5);
}

@fragment
fn fs_main(in: VertexOut) -> @location(0) vec4<f32> {
  let tuv = transformUv(in.uv);
  let inBounds = tuv.x >= 0.0 && tuv.x <= 1.0 && tuv.y >= 0.0 && tuv.y <= 1.0;
  let suv = clamp(tuv, vec2<f32>(0.0), vec2<f32>(1.0));
  var base = textureSampleLevel(srcTex, srcSamp, suv, 0.0);
  if (u.chromatic > 0.0005) {
    let shift = vec2<f32>(u.chromatic, 0.0);
    let rC = textureSampleLevel(srcTex, srcSamp, clamp(suv + shift, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0).r;
    let bC = textureSampleLevel(srcTex, srcSamp, clamp(suv - shift, vec2<f32>(0.0), vec2<f32>(1.0)), 0.0).b;
    base = vec4<f32>(rC, base.g, bC, base.a);
  }
  if (!inBounds) {
    return vec4<f32>(0.0, 0.0, 0.0, 0.0);
  }
  let gain = pow(2.0, u.exposure);
  var rgb = base.rgb * gain + vec3<f32>(u.temperature * 0.09, 0.0, -u.temperature * 0.09);
  let con = 1.0 + u.contrast * 0.85;
  rgb = (rgb - vec3<f32>(0.5)) * con + vec3<f32>(0.5);
  let luma = dot(rgb, vec3<f32>(0.299, 0.587, 0.114));
  rgb = mix(vec3<f32>(luma), rgb, 1.0 + u.saturation);
  if (u.lutStrength > 0.001) {
    rgb = mix(rgb, sampleLut17(rgb), u.lutStrength);
  }
  if (u.vignette > 0.001) {
    let d = length((in.uv - vec2<f32>(0.5)) * 1.4142);
    let vig = 1.0 - u.vignette * smoothstep(0.65, 1.15, d);
    rgb = rgb * vig;
  }
  return vec4<f32>(clamp(rgb, vec3<f32>(0.0), vec3<f32>(1.0)), base.a * u.opacity);
}
`;

export const EXCAT_BLEND_PASS_WGSL = /* wgsl */ `
${EXCAT_QUAD_VERTEX_WGSL}

@group(0) @binding(0) var blendSamp: sampler;
@group(0) @binding(1) var bgTex: texture_2d<f32>;
@group(0) @binding(2) var fgTex: texture_2d<f32>;

@fragment
fn fs_blend(in: VertexOut) -> @location(0) vec4<f32> {
  let dst = textureSampleLevel(bgTex, blendSamp, in.uv, 0.0);
  let src = textureSampleLevel(fgTex, blendSamp, in.uv, 0.0);
  let rgb = src.rgb * src.a + dst.rgb * (1.0 - src.a);
  let a = src.a + dst.a * (1.0 - src.a);
  return vec4<f32>(rgb, a);
}
`;
