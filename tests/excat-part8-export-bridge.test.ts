// SPDX-License-Identifier: MIT

import assert from 'node:assert/strict';
import test from 'node:test';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { attachExcatRuntimeBridge } from '@/lib/excat/api/runtime-bridge';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import { probeHdr10Support } from '@/lib/excat/export/export-capabilities';
import { clearExportCheckpoint, readExportCheckpoint, writeExportCheckpoint } from '@/lib/excat/host/export-checkpoint';
import { MemoryStorageAdapter } from '@/lib/excat/host/storage';

const FRAME = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

test('Part 8: OPFS export checkpoints persist, read back, and clear cleanly', async () => {
  const storage = new MemoryStorageAdapter();
  await writeExportCheckpoint(storage, {
    projectId: 'proj_exp',
    specKey: 'mp4_1920x1080',
    completedFrames: 45,
    totalFrames: 120,
    updatedAt: '2026-12-07T00:00:00Z',
  });
  const loaded = await readExportCheckpoint(storage, 'proj_exp');
  assert.equal(loaded?.completedFrames, 45);
  assert.equal(loaded?.totalFrames, 120);

  await clearExportCheckpoint(storage, 'proj_exp');
  assert.equal(await readExportCheckpoint(storage, 'proj_exp'), null);
  assert.equal(await probeHdr10Support(3840, 2160, 60), false);
});

test('Part 8: Runtime window.__EXCAT_RPC__ bridge executes MCP tools/list & tools/call', () => {
  const g = globalThis as unknown as {
    window?: { location: { origin: string }; addEventListener: () => void; removeEventListener: () => void; postMessage: () => void; __EXCAT_RPC__?: { invoke: (r: unknown) => unknown } };
  };
  const prevWin = g.window;
  g.window = { location: { origin: 'http://localhost:3000' }, addEventListener: () => {}, removeEventListener: () => {}, postMessage: () => {} };

  try {
    const dispatcher = new ExcatDispatcher(createEmptyDocument(FRAME));
    const detach = attachExcatRuntimeBridge(dispatcher);
    const bridge = g.window.__EXCAT_RPC__;
    assert.ok(bridge);

    const listRes = bridge.invoke({ jsonrpc: '2.0', id: 1, method: 'tools/list' }) as { result?: { tools: unknown[] } };
    assert.ok(Array.isArray(listRes.result?.tools) && listRes.result!.tools.length >= 4);

    const callRes = bridge.invoke({
      jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'timeline.read', arguments: {} },
    }) as { result?: { width?: number } };
    assert.strictEqual(callRes.result?.width, 1920);

    detach();
    assert.equal(g.window.__EXCAT_RPC__, undefined);
  } finally {
    g.window = prevWin;
  }
});
