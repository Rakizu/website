// SPDX-License-Identifier: MIT
'use client';

import React from 'react';
import { useExcatDeviceTier } from '@/hooks/excat/useExcatDeviceTier';
import { getCoreExecutionProfile } from '@/lib/excat/core/device-tier';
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
  const profile = mounted ? getCoreExecutionProfile() : null;
  const hw = mounted ? excatHardwareChannel.getStats() : null;

  const modeTag = mounted ? (override ? override : `auto:${budget.tier}`) : 'auto';
  const coreTag = mounted && profile ? `${profile.logicalCores}C(${profile.warmWorkerCount}W)` : '';
  const fpsVal = mounted ? (telemetry.fps > 0 ? Math.round(telemetry.fps) : profile?.targetFps ?? 60) : 0;
  const fpsStr = mounted && fpsVal > 0 ? `${fpsVal}fps` : '--fps';
  const msStr = mounted && telemetry.renderMs > 0 ? `/${telemetry.renderMs.toFixed(1)}ms` : '';
  const lodStr = mounted && profile ? ` · LOD${profile.shaderLod}` : '';
  const storageTag = mounted && budget.slowStorage ? ' · HDD' : '';
  const tierCls = mounted ? TIER_CLS[budget.tier] : TIER_CLS.mid;
  const dotCls = mounted ? DOT_CLS[budget.tier] : DOT_CLS.mid;
  const hwTip = hw
    ? ` · ${hw.activeRenderPath} cores=${hw.logicalCores} workers=${hw.busyWorkers}/${hw.warmWorkers} hw=${hw.hwDecodedFrames}/${hw.hwDroppedFrames}`
    : '';

  return (
    <button
      type="button"
      onClick={cycleOverride}
      title={`Per-core performance tier & GPU LOD (click: auto / low / mid / high)${hwTip}`}
      className={`hidden md:inline-flex items-center gap-1.5 px-2 h-7 rounded bg-[#202026] border text-[10px] font-mono hover:bg-[#2A2A32] ${tierCls} ${EXCAT_PRESS} ${EXCAT_FOCUS_RING}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotCls}`} aria-hidden="true" />
      <span className="uppercase font-bold">{`${modeTag}${storageTag}`}</span>
      {coreTag && <span className="text-[#D4D4D8]">{coreTag}</span>}
      <span className="text-[#A1A1AA]">{`${fpsStr}${msStr}${lodStr}`}</span>
    </button>
  );
}
