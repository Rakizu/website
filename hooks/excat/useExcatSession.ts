// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import { createEmptyDocument } from '@/lib/excat/core/factory';
import type { Tick } from '@/lib/excat/core/ticks';
import type { CanvasFrameSpec, ExcatDocument } from '@/lib/excat/core/types';
import { importCapCutDraftJson } from '@/lib/excat/host/capcut-importer';
import { exportProjectBundleZip, importProjectBundleZip, loadProjectFromLocalFolder, saveProjectToLocalFolder } from '@/lib/excat/host/fs-folder-sync';
import { SingleFlightRunner, type JobProgress } from '@/lib/excat/host/job-runner';
import { sweepOrphanDefaultProjectMedia } from '@/lib/excat/host/opfs-orphan-sweep';
import { ProjectSessionManager, type ExcatProjectManifest } from '@/lib/excat/host/project-session';
import { cuesToCaptionCommands, parseSrtOrVtt } from '@/lib/excat/host/srt-codec';
import { MediaFramePool } from '@/lib/excat/media/frame-decoder';
import { createMediaVisualCache, revokeFilmstripUrls } from './media-visual-cache';
import { bindAdaptiveScrubProxy } from './session-proxy';
import { createBrowserStorage, getLocalFolderPicker, importSingleMediaFile, reloadProjectMediaBlobs, triggerBlobDownload } from './session-helpers';

const DEFAULT_FRAME: CanvasFrameSpec = { width: 1920, height: 1080, rate: { num: 30, den: 1 }, background: '#000000' };

export function useExcatSession() {
  const [rt] = useState(() => {
    const storage = createBrowserStorage();
    return {
      storage,
      sessionMgr: new ProjectSessionManager(storage),
      framePool: new MediaFramePool(),
      runner: new SingleFlightRunner(),
      pcmMap: new Map<string, Float32Array>(),
      visualCache: createMediaVisualCache(),
    };
  });

  const [dispatcher, setDispatcher] = useState(() => new ExcatDispatcher(createEmptyDocument(DEFAULT_FRAME, 'Proyek EXCat')));
  const [projectId, setProjectId] = useState('local_default');
  const [projectName, setProjectName] = useState('Proyek EXCat');
  const [recents, setRecents] = useState<ExcatProjectManifest[]>([]);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [jobProgress, setJobProgress] = useState<JobProgress | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const doc = useSyncExternalStore(dispatcher.subscribe, dispatcher.getSnapshot, dispatcher.getSnapshot);

  const refreshRecents = useCallback(async () => {
    setRecents(await rt.sessionMgr.listProjects().catch(() => []));
  }, [rt]);

  useEffect(() => {
    let active = true;
    void rt.sessionMgr.listProjects().then((list) => { if (active) setRecents(list); });
    return () => { active = false; };
  }, [rt]);

  useEffect(() => { rt.framePool.configureReverseStorage(rt.storage, projectId); return bindAdaptiveScrubProxy({ storage: rt.storage, projectId, runner: rt.runner, framePool: rt.framePool, onJob: setJobProgress }); }, [rt, projectId]);
  useEffect(() => { if (projectId === 'local_default') void sweepOrphanDefaultProjectMedia(rt.storage, new Set(Object.keys(dispatcher.getSnapshot().media))); }, [rt, projectId, dispatcher]);
  useEffect(() => () => { revokeFilmstripUrls(rt.visualCache); void rt.framePool.dispose(); }, [rt]);

  const applyTemplateDoc = useCallback((name: string, nextDoc: ExcatDocument, bindings?: Record<string, string>) => {
    for (const [slotId, srcId] of Object.entries(bindings ?? {})) {
      rt.framePool.aliasMedia(srcId, slotId);
      const pcm = rt.pcmMap.get(srcId);
      if (pcm) rt.pcmMap.set(slotId, pcm);
    }
    setDispatcher(new ExcatDispatcher(nextDoc));
    setProjectName(name);
    setSelectedClipId(null);
    setNotice(`Template "${name}" dimuat.`);
  }, [rt]);

  const loadIntoEngine = useCallback(async (id: string, name: string, nextDoc: ExcatDocument) => {
    setDispatcher(new ExcatDispatcher(nextDoc));
    setProjectId(id);
    setProjectName(name);
    setSelectedClipId(null);
    revokeFilmstripUrls(rt.visualCache);
    await reloadProjectMediaBlobs(id, rt.storage, rt.framePool, rt.pcmMap, nextDoc.media, rt.visualCache);
  }, [rt]);

  const createNewProject = useCallback(async (name: string, frame: CanvasFrameSpec) => {
    const created = await rt.sessionMgr.createProject(name, frame);
    await loadIntoEngine(created.manifest.id, created.manifest.name, created.doc);
    await refreshRecents();
    setNotice(`Proyek "${created.manifest.name}" dibuat.`);
  }, [rt, loadIntoEngine, refreshRecents]);

  const openSavedProject = useCallback(async (id: string) => {
    const opened = await rt.sessionMgr.openProject(id);
    await loadIntoEngine(opened.manifest.id, opened.manifest.name, opened.doc);
    setNotice(opened.recoveredFromPrev ? 'Proyek dipulihkan dari cadangan .prev.' : `Membuka "${opened.manifest.name}".`);
  }, [rt, loadIntoEngine]);

  const saveCurrentProject = useCallback(async () => {
    await rt.sessionMgr.saveProject(projectId, projectName, dispatcher.projectGet());
    await refreshRecents();
    setNotice('Proyek tersimpan ke disk browser (OPFS).');
  }, [rt, dispatcher, projectId, projectName, refreshRecents]);

  const deleteSavedProject = useCallback(async (id: string) => { await rt.sessionMgr.deleteProject(id); await refreshRecents(); }, [rt, refreshRecents]);

  const importMediaFiles = useCallback(async (files: FileList | File[], playhead: Tick) => {
    let lastId: string | null = null;
    for (const file of Array.from(files)) {
      try {
        const added = await importSingleMediaFile({
          file, projectId, playhead, storage: rt.storage, dispatcher,
          framePool: rt.framePool, runner: rt.runner, pcmMap: rt.pcmMap, visualCache: rt.visualCache, onJob: setJobProgress,
        });
        if (added) { lastId = added; const m = Object.values(dispatcher.getSnapshot().media).find((x) => x.name === file.name && x.videoCodec && !x.videoCodec.toLowerCase().startsWith('avc')); if (m) setNotice(`"${file.name}" (${m.videoCodec}): di luar target H.264.`); } else setNotice(`Gagal menambahkan "${file.name}" ke timeline.`);
      } catch (err) { setNotice(`Gagal impor "${file.name}": ${err instanceof Error ? err.message : 'Format tidak didukung'}`); }
    }
    if (lastId) setSelectedClipId(lastId);
  }, [rt, dispatcher, projectId]);

  const exportBundleZip = useCallback(async (includeMedia: boolean) => {
    const curDoc = dispatcher.projectGet();
    const manifest = await rt.sessionMgr.saveProject(projectId, projectName, curDoc);
    const bytes = await exportProjectBundleZip(manifest, curDoc, rt.storage, { includeMedia });
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    triggerBlobDownload(new Blob([copy], { type: 'application/zip' }), `${projectName.replace(/\s+/g, '-')}.excat.zip`);
  }, [rt, dispatcher, projectId, projectName]);

  const importBundleZip = useCallback(async (file: File) => {
    const imported = await importProjectBundleZip(new Uint8Array(await file.arrayBuffer()), rt.storage);
    await loadIntoEngine(imported.manifest.id, imported.manifest.name, imported.doc);
    await refreshRecents();
    setNotice(`Bundle "${imported.manifest.name}" (${imported.mediaCount} media) dimuat.`);
  }, [rt, loadIntoEngine, refreshRecents]);

  const importCapCutFile = useCallback(async (file: File) => {
    const res = importCapCutDraftJson(await file.text(), file.name.replace(/\.json$/i, ''));
    if (!res.ok) { setNotice(`Gagal impor CapCut: ${res.error}`); return; }
    const seq = res.doc.sequences[res.doc.activeSequenceId];
    const created = await rt.sessionMgr.createProject(seq.name, seq.frame);
    await rt.sessionMgr.saveProject(created.manifest.id, created.manifest.name, res.doc);
    await loadIntoEngine(created.manifest.id, created.manifest.name, res.doc);
    await refreshRecents();
    setNotice(`Draft CapCut dibuka (${res.notes.length} catatan).`);
  }, [rt, loadIntoEngine, refreshRecents]);

  const importSrtFile = useCallback(async (file: File) => {
    const cues = parseSrtOrVtt(await file.text());
    if (cues.length === 0) { setNotice('Tidak ada cue subtitle valid.'); return; }
    const addLane = dispatcher.dispatch({ op: 'laneAdd', kind: 'caption', name: 'Subtitle' });
    if (addLane.ok) dispatcher.dispatchBatch(cuesToCaptionCommands(addLane.changes.lanesChanged[0], cues));
    setNotice(`${cues.length} subtitle ditambahkan.`);
  }, [dispatcher]);

  const saveLocalFolder = useCallback(async () => {
    const picker = getLocalFolderPicker();
    if (!picker) { setNotice('Gunakan Ekspor .excat ZIP pada browser ini.'); return; }
    const curDoc = dispatcher.projectGet();
    const manifest = await rt.sessionMgr.saveProject(projectId, projectName, curDoc);
    await saveProjectToLocalFolder(await picker(), manifest, curDoc);
    setNotice('Tersimpan atomik ke folder perangkat.');
  }, [rt, dispatcher, projectId, projectName]);

  const loadLocalFolder = useCallback(async () => {
    const picker = getLocalFolderPicker();
    if (!picker) { setNotice('Gunakan Impor .excat ZIP pada browser ini.'); return; }
    const loaded = await loadProjectFromLocalFolder(await picker());
    await rt.sessionMgr.saveProject(loaded.manifest.id, loaded.manifest.name, loaded.doc);
    await loadIntoEngine(loaded.manifest.id, loaded.manifest.name, loaded.doc);
    await refreshRecents();
    setNotice(`Folder "${loaded.manifest.name}" dimuat.`);
  }, [rt, loadIntoEngine, refreshRecents]);

  return {
    doc, dispatcher, framePool: rt.framePool, pcmMap: rt.pcmMap, storage: rt.storage, runner: rt.runner, visualCache: rt.visualCache,
    projectId, projectName, setProjectName, recents, selectedClipId, setSelectedClipId, applyTemplateDoc,
    jobProgress, setJobProgress, notice, setNotice, createNewProject, openSavedProject, saveCurrentProject, deleteSavedProject,
    importMediaFiles, exportBundleZip, importBundleZip, importCapCutFile, importSrtFile, saveLocalFolder, loadLocalFolder,
  };
}
