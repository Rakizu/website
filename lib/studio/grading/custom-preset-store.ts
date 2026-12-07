import type { CustomColorPreset } from '@/lib/studio/core/types';

const STORAGE_KEY = 'smpit_studio_custom_presets_v1';
const MAX_CUSTOM_PRESETS = 24;
const EMPTY_LIST: readonly CustomColorPreset[] = Object.freeze([]);

const listeners = new Set<() => void>();
let cachedList: readonly CustomColorPreset[] = EMPTY_LIST;
let hydrated = false;

function notify(): void {
  for (const fn of listeners) fn();
}

function hydrateIfNeeded(): void {
  if (hydrated || typeof window === 'undefined') return;
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      cachedList = parsed.filter(
        (item): item is CustomColorPreset =>
          Boolean(item && typeof item.id === 'string' && typeof item.label === 'string')
      );
    }
  } catch {
    cachedList = EMPTY_LIST;
  }
}

function persist(next: readonly CustomColorPreset[]): void {
  cachedList = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      const trimmed = next.slice(0, Math.max(1, next.length - 4));
      cachedList = trimmed;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
      } catch {
        // Keep in-memory list active even when storage is unavailable.
      }
    }
  }
  notify();
}

export function getCustomPresetsSnapshot(): readonly CustomColorPreset[] {
  hydrateIfNeeded();
  return cachedList;
}

export function getServerCustomPresetsSnapshot(): readonly CustomColorPreset[] {
  return EMPTY_LIST;
}

export function subscribeCustomPresets(callback: () => void): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function findCustomPresetById(id: string | null | undefined): CustomColorPreset | null {
  if (!id) return null;
  hydrateIfNeeded();
  return cachedList.find((item) => item.id === id) || null;
}

export function addCustomPreset(preset: CustomColorPreset): CustomColorPreset {
  hydrateIfNeeded();
  const next = [preset, ...cachedList.filter((item) => item.id !== preset.id)].slice(
    0,
    MAX_CUSTOM_PRESETS
  );
  persist(next);
  return preset;
}

export function removeCustomPreset(id: string): void {
  hydrateIfNeeded();
  persist(cachedList.filter((item) => item.id !== id));
}
