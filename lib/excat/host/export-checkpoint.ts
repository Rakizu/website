// SPDX-License-Identifier: MIT

import { writeAtomic, type ExcatStorageAdapter } from './storage';

export interface ExportCheckpointState {
  readonly projectId: string;
  readonly specKey: string;
  readonly completedFrames: number;
  readonly totalFrames: number;
  readonly updatedAt: string;
}

export function exportCheckpointPath(projectId: string): string {
  return `projects/${projectId}/cache/export-checkpoint.json`;
}

export async function writeExportCheckpoint(
  storage: ExcatStorageAdapter,
  state: ExportCheckpointState
): Promise<void> {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  await writeAtomic(storage, exportCheckpointPath(state.projectId), bytes);
}

export async function readExportCheckpoint(
  storage: ExcatStorageAdapter,
  projectId: string
): Promise<ExportCheckpointState | null> {
  const raw = await storage.readBytes(exportCheckpointPath(projectId));
  if (!raw) return null;
  try {
    return JSON.parse(new TextDecoder().decode(raw)) as ExportCheckpointState;
  } catch {
    return null;
  }
}

export async function clearExportCheckpoint(
  storage: ExcatStorageAdapter,
  projectId: string
): Promise<void> {
  await storage.deletePath(exportCheckpointPath(projectId)).catch(() => undefined);
}
