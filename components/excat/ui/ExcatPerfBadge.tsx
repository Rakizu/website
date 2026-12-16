// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { useExcatDeviceTier } from '@/hooks/excat/useExcatDeviceTier';
import { excatHardwareChannel } from '@/lib/excat/host/hardware-channel';

import { EXCAT_FOCUS_RING, EXCAT_PRESS } from './button-styles';

const TIER_CLS = {
  low: 'border-amber-400/40 text-amber-300',
  mid: 'border-[#00D4DA]/40 text-[#00D4DA]',
  high: 'border-emerald-400/40 text-emerald-300',
} as const;

const DOT_CLS = {
  low: 'bg-amber-400',
  mid: 'bg-[#00D4DA]',
  high: 'bg-emerald-400',
} as const;

const subscribeNoop = () => () => {};

export function ExcatPerfBadge() {
  const mounted = React.useSyncExternalStore(subscribeNoop, () => true, () => false);
  const { budget, override, telemetry, cycleOverride } = useExcatDeviceTier();
  const modeTag = mounted ? (override ? `manual:${override}` : `auto:${budget.tier}`) : 'auto';
  const fpsStr = mounted && telemetry.fps > 0 ? `${Math.round(telemetry.fps)}fps` : '--fps';
  const msStr = mounted && telemetry.renderMs > 0 ? `${telemetry.renderMs.toFixed(0)}ms` : '';
  const memStr = mounted && telemetry.heapMb !== null ? ` · ${telemetry.heapMb}MB` : '';
  const storageTag = mounted && budget.slowStorage ? ' · HDD' : '';
  const tierCls = mounted ? TIER_CLS[budget.tier] : TIER_CLS.mid;
  const dotCls = mounted ? DOT_CLS[budget.tier] : DOT_CLS.mid;
  const hw = mounted ? excatHardwareChannel.getStats() : null;
  const hwTip = hw ? ` · ${hw.activeRenderPath} hw=${hw.hwDecodedFrames}/${hw.hwDroppedFrames}` : '';

  return (
    <button
      type="button"
      onClick={cycleOverride}
      title={`Device performance tier & preview telemetry (click to cycle auto / low / mid / high)${hwTip}`}
      className={`hidden md:inline-flex items-center gap-1.5 px-2 h-7 rounded bg-[#202026] border text-[10px] font-mono hover:bg-[#2A2A32] ${tierCls} ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} aria-hidden="true" />
      <span className="uppercase font-bold">{`${modeTag}${storageTag}`}</span>
      <span className="text-[#A1A1AA]">{`${fpsStr}${msStr ? `/${msStr}` : ''}${memStr}`}</span>
    </button>
  );
}
