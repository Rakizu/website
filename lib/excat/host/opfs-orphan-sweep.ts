// SPDX-License-Identifier: MIT

import type { ExcatStorageAdapter } from './storage';

/** Removes unreferenced media blobs left under projects/local_default/media from prior reloaded sessions. */
export async function sweepOrphanDefaultProjectMedia(
  storage: ExcatStorageAdapter,
  activeMediaIds: ReadonlySet<string>
): Promise<number> {
  const prefix = 'projects/local_default/media';
  const files = await storage.listDir(prefix).catch(() => [] as string[]);
  let deleted = 0;
  for (const path of files) {
    if (!path.startsWith(`${prefix}/`)) continue;
    const base = path.slice(prefix.length + 1);
    if (!base || base.includes('/')) continue;
    if (!activeMediaIds.has(base)) {
      await storage.deletePath(path).catch(() => undefined);
      deleted += 1;
    }
  }
  return deleted;
}
