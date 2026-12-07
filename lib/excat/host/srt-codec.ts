// SPDX-License-Identifier: MIT

import type { ExcatCommand } from '../core/command-types';
import { asLen, asTick, rescale, TICKS_PER_SECOND, type Tick } from '../core/ticks';
import type { TitleSpec } from '../core/types';

export interface SubtitleCue {
  readonly index: number;
  readonly start: Tick;
  readonly end: Tick;
  readonly text: string;
}

function parseTimestampMs(raw: string): number | null {
  const match = raw.trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/);
  if (!match) return null;
  const hh = match[1] ? Number(match[1]) : 0;
  const mm = Number(match[2]);
  const ss = Number(match[3]);
  const ms = Number(match[4].padEnd(3, '0'));
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || !Number.isFinite(ss) || !Number.isFinite(ms)) return null;
  return ((hh * 3600 + mm * 60 + ss) * 1000) + ms;
}

function formatMs(ms: number, sep: ',' | '.'): string {
  const safe = Math.max(0, Math.round(ms));
  const millis = safe % 1000;
  const totalSec = Math.floor(safe / 1000);
  const ss = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const mm = totalMin % 60;
  const hh = Math.floor(totalMin / 60);
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${p2(hh)}:${p2(mm)}:${p2(ss)}${sep}${String(millis).padStart(3, '0')}`;
}

export function parseSrtOrVtt(input: string): SubtitleCue[] {
  const clean = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!clean) return [];

  const blocks = clean.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trimEnd());
    if (lines.length === 0 || lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE')) continue;

    const timingIdx = lines.findIndex((l) => l.includes('-->'));
    if (timingIdx < 0) continue;
    const timingLine = lines[timingIdx];
    const [leftRaw, rightRawWithSettings] = timingLine.split('-->');
    if (!leftRaw || !rightRawWithSettings) continue;

    const rightToken = rightRawWithSettings.trim().split(/\s+/)[0] ?? '';
    const startMs = parseTimestampMs(leftRaw);
    const endMs = parseTimestampMs(rightToken);
    if (startMs === null || endMs === null || endMs <= startMs) continue;

    const text = lines.slice(timingIdx + 1).join('\n').trim();
    if (!text) continue;

    cues.push({
      index: cues.length + 1,
      start: asTick(rescale(startMs, TICKS_PER_SECOND, 1000)),
      end: asTick(rescale(endMs, TICKS_PER_SECOND, 1000)),
      text,
    });
  }
  return cues;
}

export function formatSrt(cues: readonly SubtitleCue[]): string {
  return cues
    .map((cue, idx) => {
      const startMs = rescale(cue.start, 1000, TICKS_PER_SECOND);
      const endMs = rescale(cue.end, 1000, TICKS_PER_SECOND);
      return `${idx + 1}\n${formatMs(startMs, ',')} --> ${formatMs(endMs, ',')}\n${cue.text}`;
    })
    .join('\n\n')
    .concat(cues.length > 0 ? '\n' : '');
}

export function formatVtt(cues: readonly SubtitleCue[]): string {
  const body = cues
    .map((cue) => {
      const startMs = rescale(cue.start, 1000, TICKS_PER_SECOND);
      const endMs = rescale(cue.end, 1000, TICKS_PER_SECOND);
      return `${formatMs(startMs, '.')} --> ${formatMs(endMs, '.')}\n${cue.text}`;
    })
    .join('\n\n');
  return body ? `WEBVTT\n\n${body}\n` : 'WEBVTT\n';
}

export function cuesToCaptionCommands(
  laneId: string,
  cues: readonly SubtitleCue[],
  style?: Partial<Omit<TitleSpec, 'text'>>
): ExcatCommand[] {
  const sorted = [...cues].sort((a, b) => a.start - b.start);
  const commands: ExcatCommand[] = [];
  let cursor = asTick(0);

  for (const cue of sorted) {
    const start = asTick(Math.max(cue.start, cursor));
    const span = cue.end - start;
    if (span <= 0) continue;
    cursor = asTick(start + span);
    commands.push({
      op: 'clipAdd',
      laneId,
      kind: 'caption',
      mediaId: null,
      start,
      length: asLen(span),
      title: {
        text: cue.text,
        font: style?.font ?? 'Inter',
        size: style?.size ?? 0.045,
        color: style?.color ?? '#FFFFFF',
        align: style?.align ?? 'center',
        wordStyles: style?.wordStyles ?? [],
      },
    });
  }
  return commands;
}
