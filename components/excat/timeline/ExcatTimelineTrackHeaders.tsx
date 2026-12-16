// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { ChevronRight, Eye, EyeOff, Lock, Unlock, Volume2, VolumeX } from 'lucide-react';
import type { ExcatDispatcher } from '@/lib/excat/api/dispatcher';
import type { Lane } from '@/lib/excat/core/types';
import type { ExcatMessages } from '@/lib/excat/i18n/index';
import { EXCAT_FOCUS_RING, EXCAT_PRESS } from '../ui/button-styles';

interface ExcatTimelineTrackHeadersProps {
  readonly visualLanes: readonly Lane[];
  readonly dispatcher: ExcatDispatcher;
  readonly t: ExcatMessages;
  readonly isTouchLayout?: boolean;
  readonly compactHdr: boolean;
  readonly onToggleCompact: () => void;
}

export function ExcatTimelineTrackHeaders({
  visualLanes, dispatcher, t, isTouchLayout, compactHdr, onToggleCompact,
}: ExcatTimelineTrackHeadersProps) {
  const isCompact = Boolean(isTouchLayout && compactHdr);
  const btnSz = isTouchLayout ? 'w-8 h-8' : 'w-6 h-6';

  return (
    <div className={`${isCompact ? 'w-[68px]' : 'w-[144px]'} shrink-0 border-r border-white/10 bg-[#141417] overflow-y-auto transition-[width]`}>
      <div className="h-6 border-b border-white/10 px-1.5 flex items-center justify-between text-[10px] font-bold uppercase text-[#A1A1AA]">
        <span className="truncate">{isCompact ? 'Trk' : t.timeline.trackHeader}</span>
        {isTouchLayout && (
          <button type="button" onClick={onToggleCompact} aria-label="Toggle track header width" className="w-6 h-5 rounded hover:bg-[#2B2B33] inline-flex items-center justify-center">
            <ChevronRight className={`w-3.5 h-3.5 transition-transform ${compactHdr ? '' : 'rotate-180'}`} aria-hidden="true" />
          </button>
        )}
      </div>
      {visualLanes.map((lane) => (
        <div key={lane.id} className="h-12 px-1.5 border-b border-white/6 flex items-center justify-between gap-0.5 text-[11px]">
          {!isCompact && <span className="font-medium text-[#E4E4E7] truncate">{lane.name}</span>}
          <div className="flex items-center gap-0.5 shrink-0">
            <button type="button" onClick={() => dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'muted', value: !lane.muted })} title={t.timeline.muteTrackTip} aria-label={`${t.timeline.muteTrackTip} ${lane.name}`} aria-pressed={lane.muted} className={`${btnSz} rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.muted ? 'bg-red-500/15' : 'hover:bg-[#2B2B33]'}`}>
              {lane.muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-[#A1A1AA]" />}
            </button>
            {!isCompact && (
              <button type="button" onClick={() => dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'hidden', value: !lane.hidden })} title={t.timeline.hideTrackTip} aria-label={`${t.timeline.hideTrackTip} ${lane.name}`} aria-pressed={lane.hidden} className={`${btnSz} rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.hidden ? 'bg-red-500/15' : 'hover:bg-[#2B2B33]'}`}>
                {lane.hidden ? <EyeOff className="w-3.5 h-3.5 text-red-400" /> : <Eye className="w-3.5 h-3.5 text-[#A1A1AA]" />}
              </button>
            )}
            <button type="button" onClick={() => dispatcher.dispatch({ op: 'laneToggle', laneId: lane.id, field: 'locked', value: !lane.locked })} title={t.timeline.lockTrackTip} aria-label={`${t.timeline.lockTrackTip} ${lane.name}`} aria-pressed={lane.locked} className={`${btnSz} rounded inline-flex items-center justify-center ${EXCAT_PRESS} ${EXCAT_FOCUS_RING} ${lane.locked ? 'bg-[#00D4DA]/15' : 'hover:bg-[#2B2B33]'}`}>
              {lane.locked ? <Lock className="w-3.5 h-3.5 text-[#00D4DA]" /> : <Unlock className="w-3.5 h-3.5 text-[#A1A1AA]" />}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
