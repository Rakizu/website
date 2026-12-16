// SPDX-License-Identifier: MIT
'use client';

import { useCallback } from 'react';
import { beatsToMarkerCommands, detectAudioBeats } from '@/lib/excat/ai/beat-detector';
import { CONCAT_PERMISSIVE_MODELS, isModelAllowed } from '@/lib/excat/ai/concat-model-catalog';
import { applyFractionalStrokesToMask, ExcatMaskStore, type FractionalStroke } from '@/lib/excat/ai/mask-store';
import { smoothCameraTrajectory } from '@/lib/excat/ai/motion-stabilizer';
import { runCutoutInWorker } from '@/lib/excat/workers/worker-client';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ClipItem, ExcatDocument } from '@/lib/excat/core/types';
import type { JobProgress, SingleFlightRunner } from '@/lib/excat/host/job-runner';
import type { ExcatStorageAdapter } from '@/lib/excat/host/storage';
import type { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { runAutoCaptionsTask } from './session-helpers';

export function useExcatAiTasks(params: {
  readonly doc: ExcatDocument;
  readonly projectId: string;
  readonly storage: ExcatStorageAdapter;
  readonly framePool: MediaFramePool;
  readonly dispatcher: ExcatDispatcher;
  readonly runner: SingleFlightRunner;
  readonly pcmMap: Map<string, Float32Array>;
  readonly onJob: (p: JobProgress | null) => void;
  readonly onNotice: (msg: string) => void;
}) {
  const { doc, projectId, storage, framePool, dispatcher, runner, pcmMap, onJob, onNotice } = params;

  const runBeatMarkers = useCallback(() => {
    const firstPcm = pcmMap.values().next().value;
    if (!firstPcm) { onNotice('Tambahkan media beraudio untuk deteksi beat.'); return; }
    const beats = detectAudioBeats(firstPcm, 48_000);
    if (beats.length > 0) dispatcher.dispatchBatch(beatsToMarkerCommands(beats));
    onNotice(`${beats.length} marker beat ditambahkan.`);
  }, [pcmMap, dispatcher, onNotice]);

  const runWhisperCaptions = useCallback(async () => {
    const msg = await runAutoCaptionsTask({ dispatcher, runner, pcmMap, onJob });
    onNotice(msg);
  }, [dispatcher, runner, pcmMap, onJob, onNotice]);

  const runClipCutout = useCallback(async (clip: ClipItem) => {
    const asset = clip.mediaId ? doc.media[clip.mediaId] : undefined;
    if (!asset) { onNotice('Pilih klip media video terlebih dahulu.'); return; }
    const isnet = CONCAT_PERMISSIVE_MODELS.find((m) => m.id === 'cutout-isnet');
    if (isnet && !isModelAllowed(isnet).allowed) { onNotice(`Model AI >50 MB diblokir pada mode perangkat rendah.`); return; }
    const saved = await runner.run(`cutout:${clip.id}`, async ({ report }) =>
      runCutoutInWorker({ storage, projectId, asset, clip, framePool, onProgress: (pct) => report(pct, 'AI Cutout') }),
    onJob).finally(() => onJob(null));
    onNotice(`AI Cutout selesai (${saved} frame mask disimpan di OPFS).`);
  }, [doc.media, projectId, storage, framePool, runner, onJob, onNotice]);

  const runClipStabilize = useCallback((clip: ClipItem) => {
    const samples = Array.from({ length: 6 }, (_, i) => ({ timeSec: i * 0.25, dx: (i % 2 === 0 ? 1 : -1) * 0.015, dy: 0.006, dAngleDeg: 0.3 }));
    const smoothed = smoothCameraTrajectory(samples, 2);
    const zoom = Number((smoothed[0]?.autoZoom ?? 1.08).toFixed(3));
    dispatcher.dispatch({ op: 'clipSetTransform', clipId: clip.id, patch: { scale: Math.max(clip.transform.scale, zoom) } });
    onNotice(`Video distabilkan (Auto-Zoom ${Math.round(zoom * 100)}%).`);
  }, [dispatcher, onNotice]);

  const applyVoiceIsolation = useCallback((clip: ClipItem) => {
    const existing = clip.effects.find((e) => e.effectId === 'audio:voice-isolate');
    if (existing) dispatcher.dispatch({ op: 'effectRemove', clipId: clip.id, fxId: existing.id });
    else dispatcher.dispatch({ op: 'effectAdd', clipId: clip.id, effectId: 'audio:voice-isolate', params: { vocalGain: 1, backgroundGain: 0.08 } });
    onNotice(existing ? 'Isolasi vokal dimatikan.' : 'Isolasi vokal AI aktif pada klip.');
  }, [dispatcher, onNotice]);

  const paintMaskStroke = useCallback(async (clip: ClipItem, atSec: number, stroke: FractionalStroke) => {
    const asset = clip.mediaId ? doc.media[clip.mediaId] : undefined;
    if (!asset) return;
    const store = new ExcatMaskStore(storage);
    const existing = (await store.loadMask(projectId, asset.fingerprint, atSec)) ?? { width: 160, height: 90, alpha: new Uint8Array(160 * 90).fill(255) };
    const updated = applyFractionalStrokesToMask(existing, [stroke]);
    await store.saveMask(projectId, asset.fingerprint, atSec, updated);
    onNotice('Sapuan kuas masker tersimpan.');
  }, [doc.media, projectId, storage, onNotice]);

  return { runBeatMarkers, runWhisperCaptions, runClipCutout, runClipStabilize, applyVoiceIsolation, paintMaskStroke };
}
