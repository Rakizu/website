'use client';

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

export const WARM_SECTION_EVENT = 'warm-section';

export function dispatchWarmSection(targetHref: string) {
  if (typeof window === 'undefined' || !targetHref) return;
  const hashIdx = targetHref.indexOf('#');
  if (hashIdx === -1) return;
  const normalized = targetHref.slice(hashIdx);
  if (normalized.length < 2) return;
  window.dispatchEvent(new CustomEvent(WARM_SECTION_EVENT, { detail: { target: normalized } }));
}

export function warmImageQueue(urls: string[], concurrency = 2): () => void {
  if (typeof window === 'undefined' || urls.length === 0) return () => {};

  const unique = Array.from(new Set(urls.filter(Boolean)));
  if (unique.length === 0) return () => {};

  let cancelled = false;
  let nextIdx = 0;

  const decodeUrl = (src: string) =>
    new Promise<void>((resolve) => {
      if (cancelled) {
        resolve();
        return;
      }
      const img = new window.Image();
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      img.decoding = 'async';
      img.onload = () => {
        if (!cancelled && typeof img.decode === 'function') {
          img.decode().then(done, done);
        } else {
          done();
        }
      };
      img.onerror = done;
      img.src = src;
      if (img.complete && img.naturalWidth > 0) {
        if (!cancelled && typeof img.decode === 'function') {
          img.decode().then(done, done);
        } else {
          done();
        }
      }
    });

  const worker = async () => {
    while (!cancelled && nextIdx < unique.length) {
      const idx = nextIdx;
      nextIdx += 1;
      await decodeUrl(unique[idx]);
    }
  };

  const count = Math.min(Math.max(1, concurrency), unique.length);
  for (let i = 0; i < count; i += 1) {
    void worker();
  }

  return () => {
    cancelled = true;
  };
}

interface UseSectionImageWarmupOptions {
  anchorId?: string;
  rootMargin?: string;
  idleDelayMs?: number;
  preloadUrls?: string[];
}

export function useSectionImageWarmup(
  ref: RefObject<HTMLElement | null>,
  options: UseSectionImageWarmupOptions = {}
): boolean {
  const { anchorId, rootMargin = '2600px 0px', idleDelayMs, preloadUrls } = options;
  const [isWarm, setIsWarm] = useState(false);
  const warmedRef = useRef(false);

  useEffect(() => {
    if (isWarm) return;

    const triggerWarm = () => {
      if (warmedRef.current) return;
      warmedRef.current = true;
      setIsWarm(true);
    };

    const targetEl = ref.current;
    let observer: IntersectionObserver | null = null;
    if (targetEl && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            triggerWarm();
          }
        },
        { rootMargin }
      );
      observer.observe(targetEl);
    }

    const handleWarmEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ target?: string }>).detail;
      if (anchorId && detail?.target === anchorId) {
        triggerWarm();
      }
    };
    if (anchorId) {
      window.addEventListener(WARM_SECTION_EVENT, handleWarmEvent);
    }

    let delayTimer: number | undefined;
    let idleId: number | undefined;
    let fallbackTimer: number | undefined;

    const conn = (navigator as { connection?: { saveData?: boolean } }).connection;
    const scheduleIdleWarm = () => {
      if (idleDelayMs === undefined || conn?.saveData) return;
      delayTimer = window.setTimeout(() => {
        const ric = (
          window as unknown as {
            requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
          }
        ).requestIdleCallback;
        if (typeof ric === 'function') {
          idleId = ric(triggerWarm, { timeout: 1200 });
        } else {
          fallbackTimer = window.setTimeout(triggerWarm, 250);
        }
      }, idleDelayMs);
    };

    const handleLoad = () => {
      scheduleIdleWarm();
    };

    if (idleDelayMs !== undefined && !conn?.saveData) {
      if (document.readyState === 'complete') {
        scheduleIdleWarm();
      } else {
        window.addEventListener('load', handleLoad, { once: true });
      }
    }

    return () => {
      observer?.disconnect();
      if (anchorId) {
        window.removeEventListener(WARM_SECTION_EVENT, handleWarmEvent);
      }
      window.removeEventListener('load', handleLoad);
      if (delayTimer !== undefined) window.clearTimeout(delayTimer);
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void })
        .cancelIdleCallback;
      if (idleId !== undefined && typeof cic === 'function') {
        cic(idleId);
      }
    };
  }, [ref, anchorId, rootMargin, idleDelayMs, isWarm]);

  useEffect(() => {
    if (!isWarm || !preloadUrls || preloadUrls.length === 0) return;
    return warmImageQueue(preloadUrls, 2);
  }, [isWarm, preloadUrls]);

  return isWarm;
}
