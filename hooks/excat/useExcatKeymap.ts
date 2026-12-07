// SPDX-License-Identifier: MIT
'use client';

import { useEffect } from 'react';
import type { FrameRate } from '@/lib/excat/core/ticks';
import type { TimelineToolMode } from './useTimelinePointer';

interface ExcatKeymapOpts {
  readonly fps: FrameRate;
  readonly onTogglePlay: () => void;
  readonly onShuttle: (dir: -1 | 0 | 1) => void;
  readonly onStepFrame: (delta: number, rate: FrameRate) => void;
  readonly onSplitSelected: () => void;
  readonly onTrimLeftRipple?: () => void;
  readonly onTrimRightRipple?: () => void;
  readonly onRemoveSelected: () => void;
  readonly onAddMarker: () => void;
  readonly onUndo: () => void;
  readonly onRedo: () => void;
  readonly onSave: () => void;
  readonly onSelectToolMode?: (mode: TimelineToolMode) => void;
  readonly onToggleMagnet?: () => void;
  readonly onToggleSnap?: () => void;
  readonly onToggleLinkage?: () => void;
  readonly onZoomFit?: () => void;
}

export function useExcatKeymap(opts: ExcatKeymapOpts): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) return;

      const meta = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (meta && key === 'z') { e.preventDefault(); if (e.shiftKey) opts.onRedo(); else opts.onUndo(); return; }
      if (meta && key === 's') { e.preventDefault(); opts.onSave(); return; }
      if (meta && key === 'b') { e.preventDefault(); opts.onSplitSelected(); return; }
      if (meta || e.altKey) return;

      if (e.shiftKey) {
        if (key === 'l') { e.preventDefault(); opts.onToggleLinkage?.(); }
        else if (key === 'z') { e.preventDefault(); opts.onZoomFit?.(); }
        return;
      }

      if (e.code === 'Space') { e.preventDefault(); opts.onTogglePlay(); }
      else if (key === 'j') opts.onShuttle(-1);
      else if (key === 'k') opts.onShuttle(0);
      else if (key === 'l') opts.onShuttle(1);
      else if (key === 'a') opts.onSelectToolMode?.('select');
      else if (key === 'b') opts.onSelectToolMode?.('blade');
      else if (key === 'p') opts.onToggleMagnet?.();
      else if (key === 'n') opts.onToggleSnap?.();
      else if (e.key === 'ArrowLeft') { e.preventDefault(); opts.onStepFrame(-1, opts.fps); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); opts.onStepFrame(1, opts.fps); }
      else if (key === 's') { e.preventDefault(); opts.onSplitSelected(); }
      else if (key === 'q') { e.preventDefault(); opts.onTrimLeftRipple?.(); }
      else if (key === 'w') { e.preventDefault(); opts.onTrimRightRipple?.(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); opts.onRemoveSelected(); }
      else if (key === 'm') opts.onAddMarker();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [opts]);
}
