// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect } from 'react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Tick } from '@/lib/excat/core/ticks';
import type { ClipItem } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import type { TimelineToolLabels } from '@/lib/excat/i18n/tools-labels';

interface ExcatClipContextMenuProps {
  readonly x: number;
  readonly y: number;
  readonly clip: ClipItem;
  readonly playhead: Tick;
  readonly dispatcher: ExcatDispatcher;
  readonly t: ExcatMessages;
  readonly labels: TimelineToolLabels;
  readonly onClose: () => void;
  readonly onClearSelection: () => void;
}

export function ExcatClipContextMenu({
  x,
  y,
  clip,
  playhead,
  dispatcher,
  t,
  labels,
  onClose,
  onClearSelection,
}: ExcatClipContextMenuProps) {
  useEffect(() => {
    const close = () => onClose();
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [onClose]);

  const inside = playhead > clip.start && playhead < clip.start + clip.length;
  const run = (fn: () => void) => { fn(); onClose(); };

  return (
    <div
      role="menu"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[270] w-48 py-1 rounded-lg border border-white/15 bg-[#1B1B20] text-[#F4F4F5] shadow-2xl text-xs"
    >
      {inside && (
        <button type="button" onClick={() => run(() => dispatcher.dispatch({ op: 'clipSplit', clipIds: [clip.id], at: playhead }))} className="w-full px-3 py-1.5 text-left hover:bg-[#2B2B33] flex justify-between cursor-pointer">
          <span>{t.timeline.splitLabel}</span><kbd className="text-[10px] font-mono text-[#00D4DA]">Ctrl+B</kbd>
        </button>
      )}
      {clip.kind === 'media' && clip.mediaId && !clip.audioMuted && (
        <button type="button" onClick={() => run(() => dispatcher.dispatch({ op: 'clipDetachAudio', clipId: clip.id }))} className="w-full px-3 py-1.5 text-left hover:bg-[#2B2B33] cursor-pointer">
          {labels.detachAudio}
        </button>
      )}
      {clip.kind === 'media' && (
        <>
          <button type="button" onClick={() => run(() => dispatcher.dispatch({ op: 'clipFreezeFrame', clipId: clip.id, at: playhead }))} className="w-full px-3 py-1.5 text-left hover:bg-[#2B2B33] cursor-pointer">
            {labels.freeze}
          </button>
          <button type="button" onClick={() => run(() => dispatcher.dispatch({ op: 'clipSetReversed', clipId: clip.id, reversed: !clip.reversed }))} className="w-full px-3 py-1.5 text-left hover:bg-[#2B2B33] cursor-pointer">
            {labels.reverse}
          </button>
        </>
      )}
      <button type="button" onClick={() => run(() => dispatcher.dispatch({ op: 'clipToggleDisabled', clipId: clip.id, disabled: !clip.disabled }))} className="w-full px-3 py-1.5 text-left hover:bg-[#2B2B33] cursor-pointer">
        {clip.disabled ? labels.enableClip : labels.disableClip}
      </button>
      <div className="my-1 border-t border-white/10" />
      <button type="button" onClick={() => run(() => { dispatcher.dispatch({ op: 'clipRemove', clipIds: [clip.id] }); onClearSelection(); })} className="w-full px-3 py-1.5 text-left text-red-400 hover:bg-red-500/15 flex justify-between cursor-pointer">
        <span>{t.timeline.deleteLabel}</span><kbd className="text-[10px] font-mono">Del</kbd>
      </button>
    </div>
  );
}
