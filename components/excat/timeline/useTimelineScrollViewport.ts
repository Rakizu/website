// SPDX-License-Identifier: MIT
'use client';

import { useEffect, useState, type RefObject } from 'react';

export function useTimelineScrollViewport(scrollRef: RefObject<HTMLDivElement | null>) {
  const [viewport, setViewport] = useState({ scrollLeft: 0, viewportWidth: 1280 });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let rafId = 0;
    const sync = () => {
      rafId = 0;
      const sl = el.scrollLeft;
      const vw = el.clientWidth || 1280;
      setViewport((prev) => (prev.scrollLeft === sl && prev.viewportWidth === vw ? prev : { scrollLeft: sl, viewportWidth: vw }));
    };
    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(sync);
    };
    sync();
    el.addEventListener('scroll', schedule, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener('scroll', schedule);
      ro?.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [scrollRef]);

  return viewport;
}
