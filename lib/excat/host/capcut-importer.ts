// SPDX-License-Identifier: MIT

import { createEmptyDocument } from '../core/factory';
import { runCommand } from '../core/run';
import { asLen, asTick, rescale, TICKS_PER_SECOND } from '../core/ticks';
import type { ExcatDocument, LaneKind, MediaAsset } from '../core/types';
import { validateDocument } from '../core/validator';
import { snapFloatFpsToFrameRate } from '../media/media-probe';

interface CapCutMaterial {
  readonly id?: string; readonly material_name?: string; readonly path?: string;
  readonly duration?: number; readonly width?: number; readonly height?: number; readonly content?: string;
}
interface CapCutSegment {
  readonly material_id?: string; readonly speed?: number;
  readonly target_timerange?: { readonly start?: number; readonly duration?: number };
  readonly source_timerange?: { readonly start?: number; readonly duration?: number };
}
interface CapCutDraft {
  readonly canvas_config?: { readonly width?: number; readonly height?: number };
  readonly fps?: number;
  readonly materials?: { readonly videos?: readonly CapCutMaterial[]; readonly audios?: readonly CapCutMaterial[]; readonly texts?: readonly CapCutMaterial[] };
  readonly tracks?: readonly { readonly type?: string; readonly segments?: readonly CapCutSegment[] }[];
}

function usToTicks(us: number | undefined): number {
  const safe = typeof us === 'number' && Number.isFinite(us) && us >= 0 ? Math.round(us) : 0;
  return rescale(safe, TICKS_PER_SECOND, 1_000_000);
}

function parseTextContent(raw: string | undefined): string {
  if (!raw) return 'Teks';
  if (raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { text?: string };
      if (typeof parsed.text === 'string' && parsed.text.trim()) return parsed.text;
    } catch {
      return raw;
    }
  }
  return raw;
}

function registerMaterials(
  doc: ExcatDocument,
  list: readonly CapCutMaterial[] | undefined,
  kind: 'video' | 'audio',
  rate: { num: number; den: number } | null
): { doc: ExcatDocument; idMap: Map<string, MediaAsset> } {
  let cur = doc;
  const idMap = new Map<string, MediaAsset>();
  for (const item of list ?? []) {
    if (!item.id) continue;
    const asset: MediaAsset = {
      id: `cc_${item.id}`,
      name: item.material_name || item.path || `${kind}_${item.id}`,
      kind,
      fingerprint: `capcut:${item.id}`,
      width: item.width && item.width > 0 ? Math.round(item.width) : (kind === 'video' ? 1920 : 0),
      height: item.height && item.height > 0 ? Math.round(item.height) : (kind === 'video' ? 1080 : 0),
      rate,
      duration: asLen(Math.max(1, usToTicks(item.duration ?? 5_000_000))),
      hasAudio: kind === 'audio' || kind === 'video',
    };
    const res = runCommand(cur, { op: 'mediaAdd', asset });
    if (res.ok) {
      cur = res.doc;
      idMap.set(item.id, asset);
    }
  }
  return { doc: cur, idMap };
}

export function importCapCutDraftJson(
  rawText: string,
  projectName = 'Imported CapCut Draft'
): { readonly ok: true; readonly doc: ExcatDocument; readonly notes: readonly string[] } | { readonly ok: false; readonly error: string } {
  let raw: CapCutDraft;
  try {
    raw = JSON.parse(rawText) as CapCutDraft;
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid CapCut JSON' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'CapCut draft JSON must be an object' };
  }

  const rate = snapFloatFpsToFrameRate(raw.fps ?? 30);
  const frame = {
    width: raw.canvas_config?.width && raw.canvas_config.width > 0 ? Math.round(raw.canvas_config.width) : 1920,
    height: raw.canvas_config?.height && raw.canvas_config.height > 0 ? Math.round(raw.canvas_config.height) : 1080,
    rate,
    background: '#000000',
  };

  const notes: string[] = [];
  let doc = createEmptyDocument(frame, projectName);
  const vidReg = registerMaterials(doc, raw.materials?.videos, 'video', rate);
  doc = vidReg.doc;
  const audReg = registerMaterials(doc, raw.materials?.audios, 'audio', null);
  doc = audReg.doc;

  const textMap = new Map<string, string>();
  for (const t of raw.materials?.texts ?? []) {
    if (t.id) textMap.set(t.id, parseTextContent(t.content));
  }

  const occupied = new Map<string, { start: number; end: number }[]>();
  const overlaps = (laneId: string, start: number, end: number) =>
    (occupied.get(laneId) ?? []).some((iv) => start < iv.end && end > iv.start);

  for (const track of raw.tracks ?? []) {
    const tType = track.type ?? '';
    const laneKind: LaneKind | null = tType === 'video' ? 'video' : tType === 'audio' ? 'audio' : tType === 'text' ? 'title' : null;
    if (!laneKind) {
      notes.push(`Ignored unsupported CapCut track type: ${tType || 'unknown'}`);
      continue;
    }

    const baseRes = runCommand(doc, { op: 'laneAdd', kind: laneKind });
    if (!baseRes.ok) continue;
    doc = baseRes.doc;
    const baseLaneId = baseRes.changes.lanesChanged[0];

    for (const seg of track.segments ?? []) {
      const start = usToTicks(seg.target_timerange?.start);
      let length = Math.max(1, usToTicks(seg.target_timerange?.duration));
      const srcIn = usToTicks(seg.source_timerange?.start);
      const mediaAsset = seg.material_id ? (vidReg.idMap.get(seg.material_id) ?? audReg.idMap.get(seg.material_id)) : undefined;

      if (laneKind !== 'title' && !mediaAsset) {
        notes.push(`Skipped segment with missing material ${seg.material_id ?? 'unknown'}`);
        continue;
      }
      if (mediaAsset && srcIn + length > mediaAsset.duration) {
        length = Math.max(1, mediaAsset.duration - srcIn);
        notes.push(`Clamped segment duration for ${mediaAsset.name} to source length`);
      }

      let targetLane = baseLaneId;
      if (overlaps(baseLaneId, start, start + length)) {
        const ovRes = runCommand(doc, { op: 'laneAdd', kind: laneKind, name: `${laneKind} Overflow` });
        if (ovRes.ok) {
          doc = ovRes.doc;
          targetLane = ovRes.changes.lanesChanged[0];
          notes.push(`Shifted overlapping segment at ${start} ticks to overflow lane ${targetLane}`);
        }
      }

      const clipRes = runCommand(doc, {
        op: 'clipAdd',
        laneId: targetLane,
        kind: laneKind === 'title' ? 'title' : 'media',
        mediaId: mediaAsset ? mediaAsset.id : null,
        start: asTick(start),
        length: asLen(length),
        sourceIn: asTick(srcIn),
        ...(laneKind === 'title'
          ? { title: { text: textMap.get(seg.material_id ?? '') ?? 'Teks', font: 'Inter', size: 0.06, color: '#FFFFFF', align: 'center', wordStyles: [] } }
          : {}),
      });
      if (clipRes.ok) {
        doc = clipRes.doc;
        occupied.set(targetLane, [...(occupied.get(targetLane) ?? []), { start, end: start + length }]);
      }
    }
  }

  const errors = validateDocument(doc);
  if (errors.length > 0) return { ok: false, error: errors.join('; ') };
  return { ok: true, doc, notes };
}
