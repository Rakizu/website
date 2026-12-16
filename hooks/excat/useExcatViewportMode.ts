// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { classifyViewportMode, type ViewportMode, type ViewportOverride } from '@/lib/excat/core/touch-gesture-math';

const OVERRIDE_KEY = 'excat_viewport_override_v1';
const VIEWPORT_EVENT = 'excat:viewport-override';

function subscribeOverride(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(VIEWPORT_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(VIEWPORT_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function readStoredOverride(): ViewportOverride {
  try {
    const saved = window.localStorage?.getItem(OVERRIDE_KEY);
    return saved === 'tablet' || saved === 'desktop' ? saved : 'auto';
  } catch {
    return 'auto';
  }
}

export function useExcatViewportMode(): {
  readonly mode: ViewportMode;
  readonly isTablet: boolean;
  readonly isPortrait: boolean;
  readonly isTouchCapable: boolean;
  readonly override: ViewportOverride;
  readonly cycleOverride: () => void;
} {
  const override = useSyncExternalStore(subscribeOverride, readStoredOverride, (): ViewportOverride => 'auto');
  const [dims, setDims] = useState<{ w: number; h: number; coarse: boolean }>({ w: 1440, h: 900, coarse: false });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia?.('(pointer: coarse)');
    const sync = () => setDims({ w: window.innerWidth, h: window.innerHeight, coarse: Boolean(mq?.matches) });
    sync();
    window.addEventListener('resize', sync);
    mq?.addEventListener?.('change', sync);
    return () => {
      window.removeEventListener('resize', sync);
      mq?.removeEventListener?.('change', sync);
    };
  }, []);

  const cycleOverride = () => {
    const next: ViewportOverride = override === 'auto' ? 'tablet' : override === 'tablet' ? 'desktop' : 'auto';
    try {
      window.localStorage?.setItem(OVERRIDE_KEY, next);
      window.dispatchEvent(new Event(VIEWPORT_EVENT));
    } catch { /* ignore storage errors */ }
  };

  const mode = classifyViewportMode(dims.w, dims.h, dims.coarse, override);
  return {
    mode,
    isTablet: mode !== 'desktop',
    isPortrait: mode === 'tablet-portrait',
    isTouchCapable: dims.coarse || mode !== 'desktop',
    override,
    cycleOverride,
  };
}
