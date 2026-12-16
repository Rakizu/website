// SPDX-License-Identifier: MIT

import type { FramePlan, PlannedLayer } from './frame-planner';

/** Recursively collects all media layers from plan + nested subPlans (diamond-safe). */
export function collectAllPlanMediaLayers(plan: FramePlan, maxDepth = 8): PlannedLayer[] {
  const out: PlannedLayer[] = [];
  const seenLayerKeys = new Set<string>();
  const walk = (node: FramePlan, depth: number) => {
    if (depth > maxDepth) return;
    for (const layer of node.layers) {
      if (layer.kind === 'media' && layer.mediaId && !layer.mediaId.startsWith('seq:')) {
        const key = `${layer.clipId}:${layer.mediaId}:${layer.sourceTime}`;
        if (!seenLayerKeys.has(key)) {
          seenLayerKeys.add(key);
          out.push(layer);
        }
      }
      if (layer.mediaId?.startsWith('seq:') && node.subPlans) {
        const subKey = `${layer.mediaId.slice(4)}@${layer.sourceTime}`;
        const child = node.subPlans[subKey];
        if (child) walk(child, depth + 1);
      }
    }
  };
  walk(plan, 0);
  return out;
}
