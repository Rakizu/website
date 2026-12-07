import { useCallback, useEffect, useReducer, useState } from 'react';
import type { AspectPresetId, StudioEditState } from '@/lib/studio/core/types';
import { createInitialStudioState } from '@/lib/studio/core/presets';

interface HistoryStore {
  past: StudioEditState[];
  present: StudioEditState;
  future: StudioEditState[];
  baselineAspect: AspectPresetId;
}

type HistoryAction =
  | { type: 'APPLY'; updater: (prev: StudioEditState) => StudioEditState; record: boolean }
  | { type: 'COMMIT'; prevSnapshot: StudioEditState }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'RESET'; aspect: AspectPresetId };

const MAX_HISTORY = 30;

function historyReducer(store: HistoryStore, action: HistoryAction): HistoryStore {
  switch (action.type) {
    case 'APPLY': {
      const next = action.updater(store.present);
      if (next === store.present) return store;
      if (!action.record) {
        return { ...store, present: next };
      }
      const nextPast = [...store.past, store.present].slice(-MAX_HISTORY);
      return { ...store, past: nextPast, present: next, future: [] };
    }
    case 'COMMIT': {
      if (action.prevSnapshot === store.present) return store;
      const nextPast = [...store.past, action.prevSnapshot].slice(-MAX_HISTORY);
      return { ...store, past: nextPast, future: [] };
    }
    case 'UNDO': {
      if (store.past.length === 0) return store;
      const previous = store.past[store.past.length - 1];
      return {
        ...store,
        past: store.past.slice(0, -1),
        present: previous,
        future: [store.present, ...store.future].slice(0, MAX_HISTORY),
      };
    }
    case 'REDO': {
      if (store.future.length === 0) return store;
      const next = store.future[0];
      return {
        ...store,
        past: [...store.past, store.present].slice(-MAX_HISTORY),
        present: next,
        future: store.future.slice(1),
      };
    }
    case 'RESET':
      return {
        past: [],
        present: createInitialStudioState(action.aspect),
        future: [],
        baselineAspect: action.aspect,
      };
    default:
      return store;
  }
}

export function useStudioHistory(defaultAspect: AspectPresetId, shortcutsActive = true) {
  const [store, dispatch] = useReducer(historyReducer, defaultAspect, (aspect) => ({
    past: [],
    present: createInitialStudioState(aspect),
    future: [],
    baselineAspect: aspect,
  }));
  const [isComparing, setIsComparing] = useState(false);

  const applyEdit = useCallback(
    (updater: (prev: StudioEditState) => StudioEditState, record = true) => {
      dispatch({ type: 'APPLY', updater, record });
    },
    []
  );

  const commitDragSnapshot = useCallback((prevSnapshot: StudioEditState) => {
    dispatch({ type: 'COMMIT', prevSnapshot });
  }, []);

  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);
  const reset = useCallback(
    (aspect?: AspectPresetId) => dispatch({ type: 'RESET', aspect: aspect || defaultAspect }),
    [defaultAspect]
  );

  useEffect(() => {
    if (!shortcutsActive) return;

    const isEditableTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.code === 'Space') {
        e.preventDefault();
        setIsComparing(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setIsComparing(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [shortcutsActive, undo, redo]);

  return {
    state: store.present,
    canUndo: store.past.length > 0,
    canRedo: store.future.length > 0,
    applyEdit,
    commitDragSnapshot,
    undo,
    redo,
    reset,
    isComparing,
    setIsComparing,
  };
}
