// SPDX-License-Identifier: MIT
'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { getExcatMessages, isExcatLocale, type ExcatLocale, type ExcatMessages } from '@/lib/excat/i18n/index';

const STORAGE_KEY = 'excat_locale';
const LOCALE_EVENT = 'excat:locale';

function subscribeLocale(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(LOCALE_EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(LOCALE_EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

function readStoredLocale(fallback: ExcatLocale): ExcatLocale {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return isExcatLocale(saved) ? saved : fallback;
  } catch {
    return fallback;
  }
}

export function useExcatLocale(defaultLocale: ExcatLocale = 'id') {
  const locale = useSyncExternalStore(
    subscribeLocale,
    () => readStoredLocale(defaultLocale),
    () => defaultLocale
  );

  const setLocale = useCallback((next: ExcatLocale) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
      window.dispatchEvent(new Event(LOCALE_EVENT));
    } catch {
      // Ignore storage write errors.
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocale(locale === 'id' ? 'en' : 'id');
  }, [locale, setLocale]);

  const t: ExcatMessages = getExcatMessages(locale);

  return { locale, setLocale, toggleLocale, t };
}
