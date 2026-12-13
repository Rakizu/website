// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LOCAL_TTS_VOICES } from '@/lib/excat/ai/local-tts';
import { ExcatMaskStore } from '@/lib/excat/ai/mask-store';
import { EXCAT_AGENT_TOOLS } from '@/lib/excat/api/agent-bridge';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { attachExcatRuntimeBridge } from '@/lib/excat/api/runtime-bridge';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { CAPCUT_SPEED_PRESETS } from '@/lib/excat/core/speed-presets';
import { asLen, FPS_PRESETS, secondsToTicks } from '@/lib/excat/core/ticks';
import type { MediaAsset } from '@/lib/excat/core/types';
import { listEffects } from '@/lib/excat/effects/index';
import { computeSequenceDuration } from '@/lib/excat/export/video-exporter';
import { readExportCheckpoint } from '@/lib/excat/host/export-checkpoint';
import { buildStarterTemplateSpec, STARTER_RECIPE_LIST } from '@/lib/excat/host/starter-templates';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';
import { instantiateTemplate } from '@/lib/excat/host/template-bundle';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { SFX_CATALOG, VOICE_CHANGER_PRESETS } from '@/lib/excat/media/sfx-library';
import { applyTypewriterSlice, CAPCUT_CAPTION_PRESETS, CAPCUT_TITLE_PRESETS } from '@/lib/excat/text/caption-presets';
import { FUNCTIONAL_OVERLAY_SHAPES } from '@/lib/excat/text/shape-renderer';

const ROOT = process.cwd();

function collectTsFiles(dirRel: string): string[] {
  const out: string[] = [];
  const walk = (abs: string) => {
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      const p = path.join(abs, ent.name);
      if (ent.isDirectory()) walk(p);
      else if (ent.name.endsWith('.ts') || ent.name.endsWith('.tsx')) out.push(path.relative(ROOT, p).replace(/\\/g, '/'));
    }
  };
  walk(path.join(ROOT, dirRel));
  return out;
}

test('Contract Parity: All live commands, tools, effects, SFX, Voice FX, presets & templates match lib/excat/CONTRACT.md', () => {
  const contract = fs.readFileSync(path.join(ROOT, 'lib/excat/CONTRACT.md'), 'utf8');
  const cmdSrc = fs.readFileSync(path.join(ROOT, 'lib/excat/core/command-types.ts'), 'utf8');
  const ops = [...cmdSrc.matchAll(/readonly op:\s*'([^']+)'/g)].map((m) => m[1]);
  assert.ok(ops.length >= 33);

  const expectedTokens = [
    ...ops,
    ...EXCAT_AGENT_TOOLS.map((t) => t.name),
    ...listEffects().map((e) => e.id),
    ...SFX_CATALOG.map((s) => s.id),
    ...VOICE_CHANGER_PRESETS.map((v) => v.id),
    ...LOCAL_TTS_VOICES.map((v) => v.id),
    ...CAPCUT_SPEED_PRESETS.map((s) => s.id),
    ...CAPCUT_CAPTION_PRESETS.map((c) => c.id),
    ...CAPCUT_TITLE_PRESETS.map((t) => t.id),
    ...FUNCTIONAL_OVERLAY_SHAPES.map((s) => s.id),
    ...STARTER_RECIPE_LIST.map((r) => r.id),
  ];

  const missing = expectedTokens.filter((tok) => !contract.includes(`\`${tok}\``));
  assert.deepEqual(missing, [], `Missing tokens in lib/excat/CONTRACT.md: ${missing.join(', ')}`);
});

test('E2E UI Wiring: Zero orphan files, zero dead buttons, zero shortcut collisions, all Dock & Inspector tabs wired', () => {
  const uiFiles = [...collectTsFiles('components/excat'), ...collectTsFiles('hooks/excat')];
  const allCode = [...uiFiles, ...collectTsFiles('components/admin/excat'), 'app/admin/studio-video/page.tsx']
    .map((rel) => ({ rel, src: fs.readFileSync(path.join(ROOT, rel), 'utf8') }));

  for (const rel of uiFiles) {
    const base = path.basename(rel).replace(/\.tsx?$/, '');
    const refs = allCode.filter((item) => item.rel !== rel && item.src.includes(base));
    assert.ok(refs.length > 0, `Orphaned EXCat file with zero imports: ${rel}`);
  }

  for (const { rel, src } of allCode.filter((x) => x.rel.startsWith('components/excat/') || x.rel.startsWith('components/admin/excat/'))) {
    const matches = [...src.matchAll(/<button\b/g)];
    for (const m of matches) {
      const slice = src.slice(m.index, m.index + 400);
      assert.ok(slice.includes('onClick=') || slice.includes('onPointerDown=') || slice.includes('type="submit"'), `Dead button without handler in ${rel}: ${slice.slice(0, 90)}`);
    }
  }

  const dockSrc = fs.readFileSync(path.join(ROOT, 'components/excat/ExcatLeftDock.tsx'), 'utf8');
  for (const tabId of ['media', 'audio', 'text', 'stickers', 'effects', 'transitions', 'filters', 'adjust', 'templates']) {
    assert.ok(dockSrc.includes(`'${tabId}'`), `Left dock missing branch for tab ${tabId}`);
  }
  const inspSrc = fs.readFileSync(path.join(ROOT, 'components/excat/ExcatInspectorPanel.tsx'), 'utf8');
  for (const tabId of ['video', 'audio', 'speed', 'anim', 'adjust']) {
    assert.ok(inspSrc.includes(`'${tabId}'`), `Inspector missing branch for tab ${tabId}`);
  }

  const keymapSrc = fs.readFileSync(path.join(ROOT, 'hooks/excat/useExcatKeymap.ts'), 'utf8');
  for (const keyToken of ["key === 'a'", "key === 'b'", "key === 'p'", "key === 'n'", "key === 'l'", "key === 'z'"]) {
    assert.ok(keymapSrc.includes(keyToken), `Keymap missing handler for ${keyToken}`);
  }
  const toolbarSrc = fs.readFileSync(path.join(ROOT, 'components/excat/timeline/ExcatTimelineToolbar.tsx'), 'utf8');
  assert.ok(toolbarSrc.includes('shortcut="Shift+L"'), 'Linkage shortcut must be Shift+L to avoid colliding with J/K/L shuttle');
});

test('Lifecycle & Edge Cases: Template media alias, corrupt storage recovery, empty export guard, and dispose cleanup', async () => {
  const rate = FPS_PRESETS[4];
  const doc = createEmptyDocument({ width: 1920, height: 1080, rate, background: '#0B0B0E' });
  assert.ok(computeSequenceDuration(doc) > 0, 'Empty sequence still yields >= 1 frame duration cleanly');
  assert.equal(applyTypewriterSlice('', -5), '');
  assert.equal(applyTypewriterSlice('HELLO', 2), 'HELLO');

  const storage = new MemoryStorageAdapter();
  await storage.writeBytes('projects/p1/cache/export-checkpoint.json', new TextEncoder().encode('{corrupt'));
  assert.equal(await readExportCheckpoint(storage, 'p1'), null);

  const maskStore = new ExcatMaskStore(storage);
  assert.equal(await maskStore.loadMask('p1', 'missing_fp', 0), null);

  const pool = new MediaFramePool();
  pool.configureReverseStorage(storage, 'p1');
  const dummyBlob = new Blob([new Uint8Array([1, 2, 3])], { type: 'video/mp4' });
  pool.registerMedia('med_orig', dummyBlob, 'video', undefined, 'fp_1');
  pool.aliasMedia('med_orig', 'slot_1');

  const tpl = buildStarterTemplateSpec('tpl_dolly_cam');
  const asset: MediaAsset = { id: 'med_orig', name: 'cam.mp4', kind: 'video', fingerprint: 'fp_1', width: 1920, height: 1080, rate, duration: asLen(secondsToTicks(12)), hasAudio: false };
  const bindings: Record<string, MediaAsset> = {};
  for (const sId of tpl.placeholderMediaIds) bindings[sId] = asset;
  const res = instantiateTemplate(tpl, bindings);
  assert.equal(res.ok, true);

  const dispatcher = new ExcatDispatcher(res.ok ? res.doc : doc);
  const detach1 = attachExcatRuntimeBridge(dispatcher);
  const detach2 = attachExcatRuntimeBridge(dispatcher);
  detach1();
  detach2();
  await pool.dispose();
});
