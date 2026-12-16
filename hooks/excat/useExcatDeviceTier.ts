// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState } from 'react';
import {
  getPerfTelemetry,
  getTierBudget,
  getTierOverride,
  initDeviceTier,
  setTierOverride,
  subscribeTier,
  type DeviceTier,
  type PerfTelemetry,
  type TierBudget,
} from '@/lib/excat/core/device-tier';

export function useExcatDeviceTier(): {
  readonly budget: TierBudget;
  readonly override: DeviceTier | null;
  readonly telemetry: PerfTelemetry;
  readonly cycleOverride: () => void;
} {
  const [state, setState] = useState(() => ({
    budget: getTierBudget(),
    override: getTierOverride(),
    telemetry: getPerfTelemetry(),
  }));

  useEffect(() => {
    const sync = () => setState({
      budget: getTierBudget(),
      override: getTierOverride(),
      telemetry: getPerfTelemetry(),
    });
    const unsub = subscribeTier(sync);
    void initDeviceTier().then(sync);
    return unsub;
  }, []);

  const cycleOverride = () => {
    const order: readonly (DeviceTier | null)[] = [null, 'low', 'mid', 'high'];
    const idx = order.indexOf(state.override);
    setTierOverride(order[(idx + 1) % order.length] ?? null);
  };

  return { ...state, cycleOverride };
}
