// SPDX-License-Identifier: MIT

import JSZip from 'jszip';
import { parseExcatProjectJson, serializeExcatProject } from '../core/schema';
import type { ExcatDocument } from '../core/types';
import { documentPath, manifestPath, type ExcatProjectManifest } from './project-session';
import { decodeUtf8, encodeUtf8, writeAtomic, type ExcatStorageAdapter } from './storage';

export interface LocalFileHandleLike {
  getFile(): Promise<File>;
  createWritable(): Promise<{ write(data: BufferSource | string): Promise<void>; close(): Promise<void> }>;
}

export interface LocalDirectoryHandleLike {
  getFileHandle(name: string, options?: { create?: boolean }): Promise<LocalFileHandleLike>;
}

export async function exportProjectBundleZip(
  manifest: ExcatProjectManifest,
  doc: ExcatDocument,
  storage: ExcatStorageAdapter,
  opts?: { readonly includeMedia?: boolean }
): Promise<Uint8Array> {
  const zip = new JSZip();
  zip.file('excat.manifest.json', JSON.stringify(manifest, null, 2));
  zip.file('project.excat.json', serializeExcatProject(doc));

  if (opts?.includeMedia !== false) {
    for (const mediaId of Object.keys(doc.media)) {
      const bytes = await storage.readBytes(`projects/${manifest.id}/media/${mediaId}`);
      if (bytes) zip.file(`media/${mediaId}`, bytes);
    }
  }
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
}

export async function importProjectBundleZip(
  zipBytes: Uint8Array,
  storage: ExcatStorageAdapter
): Promise<{
  readonly manifest: ExcatProjectManifest;
  readonly doc: ExcatDocument;
  readonly mediaCount: number;
  readonly notes: readonly string[];
}> {
  const zip = await JSZip.loadAsync(zipBytes);
  const manifestEntry = zip.file('excat.manifest.json');
  const docEntry = zip.file('project.excat.json');
  if (!manifestEntry || !docEntry) {
    throw new Error('Bundle ZIP missing excat.manifest.json or project.excat.json');
  }

  const manifestObj = JSON.parse(await manifestEntry.async('string')) as Partial<ExcatProjectManifest>;
  if (!manifestObj || typeof manifestObj.id !== 'string' || typeof manifestObj.name !== 'string' || !manifestObj.frame) {
    throw new Error('Invalid excat.manifest.json in bundle');
  }
  const parsed = parseExcatProjectJson(await docEntry.async('string'));
  if (!parsed.ok) throw new Error(`Invalid project document in bundle: ${parsed.error}`);

  const manifest = manifestObj as ExcatProjectManifest;
  const mediaEntries: { id: string; bytes: Uint8Array }[] = [];
  for (const mediaId of Object.keys(parsed.doc.media)) {
    const entry = zip.file(`media/${mediaId}`);
    if (entry) mediaEntries.push({ id: mediaId, bytes: await entry.async('uint8array') });
  }

  // Write only after all archive members and schemas passed validation.
  await writeAtomic(storage, documentPath(manifest.id), encodeUtf8(serializeExcatProject(parsed.doc)));
  await writeAtomic(storage, manifestPath(manifest.id), encodeUtf8(JSON.stringify(manifest, null, 2)));
  for (const item of mediaEntries) {
    await writeAtomic(storage, `projects/${manifest.id}/media/${item.id}`, item.bytes);
  }
  return { manifest, doc: parsed.doc, mediaCount: mediaEntries.length, notes: parsed.notes };
}

async function writeTextHandle(dir: LocalDirectoryHandleLike, name: string, text: string): Promise<void> {
  const handle = await dir.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  const copy = new Uint8Array(encodeUtf8(text));
  await writable.write(copy);
  await writable.close();
}

export async function saveProjectToLocalFolder(
  dir: LocalDirectoryHandleLike,
  manifest: ExcatProjectManifest,
  doc: ExcatDocument
): Promise<void> {
  try {
    const prevHandle = await dir.getFileHandle('project.excat.json', { create: false });
    const prevText = decodeUtf8(new Uint8Array(await (await prevHandle.getFile()).arrayBuffer()));
    await writeTextHandle(dir, 'project.excat.json.prev', prevText);
  } catch {
    // Initial save into folder has no previous file to back up.
  }
  await writeTextHandle(dir, 'project.excat.json', serializeExcatProject(doc));
  await writeTextHandle(dir, 'excat.manifest.json', JSON.stringify(manifest, null, 2));
}

export async function loadProjectFromLocalFolder(dir: LocalDirectoryHandleLike): Promise<{
  readonly manifest: ExcatProjectManifest;
  readonly doc: ExcatDocument;
  readonly notes: readonly string[];
}> {
  const mFile = await (await dir.getFileHandle('excat.manifest.json', { create: false })).getFile();
  const manifest = JSON.parse(await mFile.text()) as ExcatProjectManifest;
  const dFile = await (await dir.getFileHandle('project.excat.json', { create: false })).getFile();
  const parsed = parseExcatProjectJson(await dFile.text());
  if (!parsed.ok) throw new Error(`Invalid local folder project: ${parsed.error}`);
  return { manifest, doc: parsed.doc, notes: parsed.notes };
}
