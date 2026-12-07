import { useCallback, useRef, useState } from 'react';
import {
  getCachedCutout,
  removeBackgroundLocally,
} from '@/lib/studio/ai/bg-remover';

export type BgRemovalStatus = 'idle' | 'running' | 'ready' | 'error';

interface RemovalState {
  key: string | null;
  status: BgRemovalStatus;
  progressText: string;
  progressPercent: number;
  error: string | null;
  cutoutCanvas: HTMLCanvasElement | null;
}

export function useBackgroundRemoval(sourceKey: string | null) {
  const [state, setState] = useState<RemovalState>({
    key: null,
    status: 'idle',
    progressText: '',
    progressPercent: 0,
    error: null,
    cutoutCanvas: null,
  });
  const runTokenRef = useRef(0);

  const cached = sourceKey ? getCachedCutout(sourceKey) : null;
  const matchesKey = state.key === sourceKey;

  const status: BgRemovalStatus = cached
    ? 'ready'
    : matchesKey
      ? state.status
      : 'idle';
  const progressText = matchesKey ? state.progressText : '';
  const progressPercent = cached ? 100 : matchesKey ? state.progressPercent : 0;
  const error = matchesKey ? state.error : null;
  const cutoutCanvas = cached || (matchesKey ? state.cutoutCanvas : null);

  const runRemoval = useCallback(
    async (sourceCanvas: HTMLCanvasElement, key: string): Promise<HTMLCanvasElement | null> => {
      const token = ++runTokenRef.current;
      setState({
        key,
        status: 'running',
        progressText: 'Menyiapkan alat pemotong latar...',
        progressPercent: 5,
        error: null,
        cutoutCanvas: null,
      });

      try {
        const result = await removeBackgroundLocally(sourceCanvas, key, (p) => {
          if (runTokenRef.current !== token) return;
          setState((prev) =>
            prev.key === key
              ? { ...prev, progressText: p.label, progressPercent: p.percent }
              : prev
          );
        });

        if (runTokenRef.current !== token) return null;
        setState({
          key,
          status: 'ready',
          progressText: 'Latar belakang berhasil dihapus',
          progressPercent: 100,
          error: null,
          cutoutCanvas: result,
        });
        return result;
      } catch (err) {
        if (runTokenRef.current !== token) return null;
        setState({
          key,
          status: 'error',
          progressText: '',
          progressPercent: 0,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal memisahkan latar belakang. Coba ulangi lagi.',
          cutoutCanvas: null,
        });
        return null;
      }
    },
    []
  );

  return { status, progressText, progressPercent, error, cutoutCanvas, runRemoval };
}
