// SPDX-License-Identifier: MIT

import { createEmptyDocument } from '../core/factory';
import { parseExcatProjectJson, serializeExcatProject } from '../core/schema';
import type { CanvasFrameSpec, ExcatDocument } from '../core/types';
import { decodeUtf8, encodeUtf8, writeAtomic, type ExcatStorageAdapter } from './storage';

export interface ExcatProjectManifest {
  readonly id: string;
  readonly name: string;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly frame: CanvasFrameSpec;
}

export interface OpenedProjectResult {
  readonly manifest: ExcatProjectManifest;
  readonly doc: ExcatDocument;
  readonly recoveredFromPrev: boolean;
  readonly notes: readonly string[];
}

export function manifestPath(projectId: string): string {
  return `projects/${projectId}/excat.manifest.json`;
}

export function documentPath(projectId: string): string {
  return `projects/${projectId}/project.excat.json`;
}

function parseManifest(raw: Uint8Array): ExcatProjectManifest | null {
  try {
    const obj = JSON.parse(decodeUtf8(raw)) as Partial<ExcatProjectManifest>;
    if (!obj || typeof obj.id !== 'string' || typeof obj.name !== 'string' || !obj.frame) return null;
    return obj as ExcatProjectManifest;
  } catch {
    return null;
  }
}

export class ProjectSessionManager {
  constructor(private readonly storage: ExcatStorageAdapter) {}

  async listProjects(): Promise<ExcatProjectManifest[]> {
    const files = await this.storage.listDir('projects');
    const manifests: ExcatProjectManifest[] = [];
    for (const file of files) {
      if (!file.endsWith('/excat.manifest.json')) continue;
      const bytes = await this.storage.readBytes(file);
      if (!bytes) continue;
      const parsed = parseManifest(bytes);
      if (parsed) manifests.push(parsed);
    }
    return manifests.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async createProject(name: string, frame: CanvasFrameSpec): Promise<{ manifest: ExcatProjectManifest; doc: ExcatDocument }> {
    const id = `proj_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    const doc = createEmptyDocument(frame, name);
    const manifest: ExcatProjectManifest = { id, name, createdAt: now, updatedAt: now, frame };
    await this.saveProject(id, name, doc, createdAtOrNow(now));
    return { manifest, doc };
  }

  async saveProject(id: string, name: string, doc: ExcatDocument, createdAtOverride?: string): Promise<ExcatProjectManifest> {
    const existingBytes = await this.storage.readBytes(manifestPath(id));
    const existing = existingBytes ? parseManifest(existingBytes) : null;
    const seq = doc.sequences[doc.activeSequenceId];
    const now = new Date().toISOString();
    const manifest: ExcatProjectManifest = {
      id,
      name,
      createdAt: createdAtOverride ?? existing?.createdAt ?? now,
      updatedAt: now,
      frame: seq.frame,
    };

    await writeAtomic(this.storage, documentPath(id), encodeUtf8(serializeExcatProject(doc)));
    await writeAtomic(this.storage, manifestPath(id), encodeUtf8(JSON.stringify(manifest, null, 2)));
    return manifest;
  }

  async openProject(id: string): Promise<OpenedProjectResult> {
    const mBytes = await this.storage.readBytes(manifestPath(id));
    const manifest = mBytes ? parseManifest(mBytes) : null;
    if (!manifest) throw new Error(`Project manifest not found or invalid: ${id}`);

    const mainBytes = await this.storage.readBytes(documentPath(id));
    if (mainBytes) {
      const parsed = parseExcatProjectJson(decodeUtf8(mainBytes));
      if (parsed.ok) {
        return { manifest, doc: parsed.doc, recoveredFromPrev: false, notes: parsed.notes };
      }
    }

    const prevBytes = await this.storage.readBytes(`${documentPath(id)}.prev`);
    if (prevBytes) {
      const parsedPrev = parseExcatProjectJson(decodeUtf8(prevBytes));
      if (parsedPrev.ok) {
        return {
          manifest,
          doc: parsedPrev.doc,
          recoveredFromPrev: true,
          notes: ['Recovered project from .prev atomic backup', ...parsedPrev.notes],
        };
      }
    }
    throw new Error(`Unable to read valid project document or backup for ${id}`);
  }

  async deleteProject(id: string): Promise<void> {
    await this.storage.deletePath(`projects/${id}`);
  }
}

function createdAtOrNow(fallback: string): string {
  return fallback || new Date().toISOString();
}
