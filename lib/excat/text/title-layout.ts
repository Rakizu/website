// SPDX-License-Identifier: MIT

import type { TitleSpec, WordStyleRange } from '../core/types';
import { applyTypewriterSlice } from './caption-presets';

export interface StyledTextRun {
  readonly text: string;
  readonly color: string;
  readonly weight: number;
  readonly scale: number;
}

export interface TitleLayoutMetrics {
  readonly fontSizePx: number;
  readonly lineHeightPx: number;
  readonly overscanPx: number;
  readonly lines: readonly (readonly StyledTextRun[])[];
  readonly boundsFrac: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

export function resolveWordStyleRuns(
  text: string,
  baseColor: string,
  wordStyles: readonly WordStyleRange[],
  baseWeight = 700
): StyledTextRun[] {
  if (!text) return [{ text: '', color: baseColor, weight: baseWeight, scale: 1 }];
  const safeStyles = Array.isArray(wordStyles) ? wordStyles : [];
  const points = new Set<number>([0, text.length]);
  for (const r of safeStyles) {
    points.add(Math.max(0, Math.min(text.length, r.from)));
    points.add(Math.max(0, Math.min(text.length, r.to)));
  }
  const sorted = [...points].sort((a, b) => a - b);
  const runs: StyledTextRun[] = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;
    const match = [...safeStyles].reverse().find((r) => start >= r.from && end <= r.to);
    runs.push({
      text: text.slice(start, end),
      color: match?.color ?? baseColor,
      weight: match?.weight ?? baseWeight,
      scale: match?.scale ?? 1,
    });
  }
  return runs;
}

export function computeTitleLayout(title: TitleSpec, frameW: number, frameH: number): TitleLayoutMetrics {
  const fontSizePx = Math.max(10, Math.round(title.size * frameH));
  const lineHeightPx = fontSizePx * 1.25;
  const overscanPx = Math.ceil(fontSizePx * 0.45);
  const fullRuns = resolveWordStyleRuns(title.text, title.color, title.wordStyles, title.weight ?? 700);

  const lines: StyledTextRun[][] = [[]];
  for (const run of fullRuns) {
    const parts = run.text.split('\n');
    for (let i = 0; i < parts.length; i += 1) {
      if (i > 0) lines.push([]);
      if (parts[i].length > 0) lines[lines.length - 1].push({ ...run, text: parts[i] });
    }
  }

  let maxUnits = 1;
  for (const line of lines) {
    const lineUnits = line.reduce((acc, r) => acc + r.text.length * r.scale, 0);
    if (lineUnits > maxUnits) maxUnits = lineUnits;
  }

  const widthFrac = Math.min(1, (maxUnits * fontSizePx * 0.56 + overscanPx * 2) / Math.max(1, frameW));
  const heightFrac = Math.min(1, (lines.length * lineHeightPx + overscanPx * 2) / Math.max(1, frameH));
  const xFrac = title.align === 'left' ? -0.42 : title.align === 'right' ? 0.42 - widthFrac : -widthFrac * 0.5;

  return { fontSizePx, lineHeightPx, overscanPx, lines, boundsFrac: { x: xFrac, y: -heightFrac * 0.5, width: widthFrac, height: heightFrac } };
}

export function renderStyledTitleCanvas2D(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  title: TitleSpec,
  frameW: number,
  frameH: number,
  isCaption = false,
  revealProgress = 1
): void {
  const effectiveTitle = revealProgress < 0.999 ? { ...title, text: applyTypewriterSlice(title.text, revealProgress) } : title;
  const layout = computeTitleLayout(effectiveTitle, frameW, frameH);
  const startY = -((layout.lines.length - 1) * layout.lineHeightPx) * 0.5;
  const showBg = effectiveTitle.bgEnabled ?? isCaption;

  if (showBg) {
    const boxW = layout.boundsFrac.width * frameW;
    const boxH = layout.boundsFrac.height * frameH;
    ctx.fillStyle = title.bgColor || 'rgba(11, 14, 24, 0.8)';
    ctx.beginPath();
    ctx.roundRect(layout.boundsFrac.x * frameW, -boxH * 0.5, boxW, boxH, 8);
    ctx.fill();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const italicPrefix = title.italic ? 'italic ' : '';

  layout.lines.forEach((line, lineIdx) => {
    const runWidths = line.map((r) => {
      const px = Math.round(layout.fontSizePx * r.scale);
      ctx.font = `${italicPrefix}${r.weight} ${px}px ${title.font}, sans-serif`;
      return ctx.measureText(r.text).width;
    });
    const totalW = runWidths.reduce((a, b) => a + b, 0);
    let cursorX = title.align === 'left' ? -frameW * 0.42 : title.align === 'right' ? frameW * 0.42 - totalW : -totalW * 0.5;
    const y = startY + lineIdx * layout.lineHeightPx;

    line.forEach((run, runIdx) => {
      const px = Math.round(layout.fontSizePx * run.scale);
      ctx.font = `${italicPrefix}${run.weight} ${px}px ${title.font}, sans-serif`;
      ctx.shadowColor = (title.shadowBlur ?? 0) > 0 ? (title.shadowColor || 'rgba(0,0,0,0.85)') : 'transparent';
      ctx.shadowBlur = title.shadowBlur ?? 0;
      const sw = title.strokeWidth ?? Math.max(2, Math.round(px * 0.08));
      if (sw > 0) {
        ctx.lineWidth = sw;
        ctx.strokeStyle = title.strokeColor || 'rgba(0, 0, 0, 0.78)';
        ctx.strokeText(run.text, cursorX, y);
      }
      ctx.fillStyle = run.color;
      ctx.fillText(run.text, cursorX, y);
      ctx.shadowBlur = 0;
      cursorX += runWidths[runIdx];
    });
  });
}
