import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLut3dToRgba,
  decodeLut17Base64,
  encodeLut17Base64,
  LUT_GRID_SIZE,
  parseCubeLutTo17,
} from '@/lib/studio/grading/lut3d-parser';
import {
  buildStudioPresetJson,
  parseImportedPresetFile,
  parseJsonStudioPreset,
  parseXmpLightroomPreset,
} from '@/lib/studio/grading/preset-parsers';

function buildCubeText(size: number, transform: (r: number, g: number, b: number) => [number, number, number], title = 'Test Look'): string {
  const lines = [`TITLE "${title}"`, `LUT_3D_SIZE ${size}`];
  for (let b = 0; b < size; b += 1) {
    for (let g = 0; g < size; g += 1) {
      for (let r = 0; r < size; r += 1) {
        const [or, og, ob] = transform(r / (size - 1), g / (size - 1), b / (size - 1));
        lines.push(`${or.toFixed(6)} ${og.toFixed(6)} ${ob.toFixed(6)}`);
      }
    }
  }
  return lines.join('\n');
}

test('.cube identity 2x2x2 and 17x17x17 preserve RGB pixel values accurately', () => {
  for (const size of [2, 17]) {
    const cube = buildCubeText(size, (r, g, b) => [r, g, b], `Identity ${size}`);
    const parsed = parseCubeLutTo17(cube);
    assert.equal(parsed.lut17.length, LUT_GRID_SIZE ** 3 * 3);

    const px = new Uint8ClampedArray([30, 128, 220, 255, 200, 75, 40, 255]);
    const copy = new Uint8ClampedArray(px);
    applyLut3dToRgba(copy, parsed.lut17, 1);

    for (let i = 0; i < px.length; i += 1) {
      assert.ok(Math.abs(copy[i] - px[i]) <= 1, `identity drift at byte ${i}: ${copy[i]} vs ${px[i]}`);
    }
  }
});

test('33x33x33 .cube warm shift resamples cleanly to compact 17^3 and respects strength', () => {
  const cube = buildCubeText(33, (r, g, b) => [Math.min(1, r * 1.15), g, Math.max(0, b * 0.8)], 'Warm Cinema');
  const preset = parseImportedPresetFile('warm-cinema.cube', cube);
  assert.equal(preset.kind, 'lut3d');
  assert.equal(preset.sourceFormat, 'cube');
  assert.equal(preset.label, 'Warm Cinema');
  assert.ok(preset.lut17Base64 && preset.lut17Base64.length < 22000);

  const lut = decodeLut17Base64(preset.lut17Base64!);
  assert.ok(lut);

  const half = new Uint8ClampedArray([120, 120, 120, 255]);
  const full = new Uint8ClampedArray([120, 120, 120, 255]);
  applyLut3dToRgba(half, lut!, 0.5);
  applyLut3dToRgba(full, lut!, 1.0);

  assert.ok(full[0] > 130 && full[2] < 105);
  assert.ok(half[0] > 120 && half[0] < full[0]);
  assert.ok(half[2] < 120 && half[2] > full[2]);
});

test('malformed and 1D .cube files are rejected with clear error messages', () => {
  assert.throws(() => parseCubeLutTo17('LUT_1D_SIZE 32\n0 0 0'), /1D LUT/);
  assert.throws(() => parseCubeLutTo17('LUT_3D_SIZE 4\n0 0 0\n1 1 1'), /Jumlah data warna/);
  assert.throws(() => parseImportedPresetFile('theme.txt', 'hello'), /Format belum didukung/);
});

test('.xmp Lightroom preset extracts Camera Raw tone attributes cleanly within Studio bounds', () => {
  const xmp = `<x:xmpmeta xmlns:x="adobe:ns:meta/">
    <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
      <rdf:Description xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/"
        crs:Exposure2012="+0.50" crs:Contrast2012="+20" crs:Shadows2012="+30" crs:Highlights2012="-40"
        crs:Vibrance="+24" crs:Temperature="6500" crs:Sharpness="20">
        <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Editorial Sekolah</rdf:li></rdf:Alt></dc:title>
      </rdf:Description>
    </rdf:RDF>
  </x:xmpmeta>`;

  const preset = parseXmpLightroomPreset(xmp, 'editorial.xmp');
  assert.equal(preset.kind, 'recipe');
  assert.equal(preset.sourceFormat, 'xmp');
  assert.equal(preset.label, 'Editorial Sekolah');
  assert.equal(preset.recipe?.brightness, 10);
  assert.equal(preset.recipe?.shadows, 15);
  assert.equal(preset.recipe?.highlights, -20);
  assert.ok((preset.recipe?.warmth ?? 0) > 0);
});

test('.json Studio preset serializes, round-trips, and rejects invalid schemas', () => {
  const lut = new Uint8Array(LUT_GRID_SIZE ** 3 * 3).fill(128);
  const original = parseJsonStudioPreset(
    buildStudioPresetJson({
      id: 'c1',
      label: 'Hijau Sekolah',
      kind: 'lut3d',
      sourceFormat: 'cube',
      lut17Base64: encodeLut17Base64(lut),
      createdAt: '2026-12-07T00:00:00Z',
    }),
    'hijau.json'
  );
  assert.equal(original.label, 'Hijau Sekolah');
  assert.equal(original.kind, 'lut3d');

  assert.throws(() => parseJsonStudioPreset('{"invalid":true}', 'bad.json'), /Struktur JSON bukan preset/);
});
