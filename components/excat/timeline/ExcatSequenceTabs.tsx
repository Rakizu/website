// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { ExcatDocument } from '@/lib/excat/core/types';
import type { TimelineToolLabels } from '@/lib/excat/i18n/tools-labels';
import { EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';

interface ExcatSequenceTabsProps {
  readonly doc: ExcatDocument;
  readonly dispatcher: ExcatDispatcher;
  readonly labels: TimelineToolLabels;
}

export function ExcatSequenceTabs({ doc, dispatcher, labels }: ExcatSequenceTabsProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const commitRename = () => {
    if (editingId && draftName.trim()) {
      dispatcher.dispatch({ op: 'sequenceRename', sequenceId: editingId, name: draftName.trim() });
    }
    setEditingId(null);
  };

  return (
    <div role="tablist" aria-label="Sequences" className="h-7 px-2 bg-[#121215] border-b border-white/8 flex items-center gap-1 overflow-x-auto shrink-0 select-none">
      {doc.sequenceOrder.map((seqId) => {
        const seq = doc.sequences[seqId];
        if (!seq) return null;
        const active = seqId === doc.activeSequenceId;
        const canRemove = doc.sequenceOrder.length > 1;
        return (
          <div
            key={seqId}
            className={`group h-5 px-2 rounded-t text-[11px] flex items-center gap-1.5 border-b-2 transition-colors ${
              active ? 'bg-[#1C1C21] border-[#00D4DA] text-white font-semibold' : 'text-[#A1A1AA] border-transparent hover:text-white hover:bg-[#1C1C21]/50'
            }`}
          >
            {editingId === seqId ? (
              <input
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                onBlur={commitRename}
                onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingId(null); }}
                className="w-24 h-4 px-1 rounded bg-[#0B0B0E] text-white text-[10px] outline-none border border-[#00D4DA]"
              />
            ) : (
              <button
                type="button"
                role="tab"
                aria-selected={active}
                title={labels.renameSequenceTip}
                onClick={() => dispatcher.dispatch({ op: 'sequenceSelect', sequenceId: seqId })}
                onDoubleClick={() => { setEditingId(seqId); setDraftName(seq.name); }}
                className={`truncate max-w-[120px] rounded px-0.5 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
              >
                {seq.name}
              </button>
            )}
            {canRemove && (
              <button
                type="button"
                onClick={() => dispatcher.dispatch({ op: 'sequenceRemove', sequenceId: seqId })}
                aria-label={`Remove ${seq.name}`}
                className={`w-4 h-4 rounded inline-flex items-center justify-center opacity-60 hover:opacity-100 text-[#A1A1AA] hover:text-red-400 ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        );
      })}
      <button
        type="button"
        title={labels.newSequenceTip}
        aria-label={labels.newSequenceTip}
        onClick={() => dispatcher.dispatch({ op: 'sequenceAdd' })}
        className={`w-6 h-6 rounded hover:bg-[#202026] text-[#A1A1AA] hover:text-[#00D4DA] inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
      >
        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
