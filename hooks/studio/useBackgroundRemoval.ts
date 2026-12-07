import { useCallback, useMemo, useRef, useState } from 'react';
import type { BackgroundSpec, BgEngineQuality } from '@/lib/studio/core/types';
import {
  buildRefinedCutoutCanvas,
  getCachedCutoutBundle,
  removeBackgroundLocally,
  type CutoutMaskBundle,
} from '@/lib/studio/ai/bg-remover';

export type BgRemovalStatus = 'idle' | 'running' | 'ready' | 'error';

interface RemovalState {
  key: string | null;
  quality: BgEngineQuality;
  status: BgRemovalStatus;
  progressText: string;
  progressPercent: number;
  error: string | null;
  bundle: CutoutMaskBundle | null;
}

export function useBackgroundRemoval(
  sourceKey: string | null,
  bgSpec: Pick<
    BackgroundSpec,
    | 'engineQuality'
    | 'edgeTighten'
    | 'edgeCrispness'
    | 'wandTolerance'
    | 'wandContiguous'
    | 'wandSeedPoint'
    | 'decontaminateStrength'
    | 'maskStrokes'
  >
) {
  const [state, setState] = useState<RemovalState>({
    key: null,
    quality: bgSpec.engineQuality,
    status: 'idle',
    progressText: '',
    progressPercent: 0,
    error: null,
    bundle: null,
  });
  const runTokenRef = useRef(0);

  const cached = sourceKey
    ? getCachedCutoutBundle(sourceKey, bgSpec.engineQuality)
    : null;
  const matchesKey = state.key === sourceKey && state.quality === bgSpec.engineQuality;

  const status: BgRemovalStatus = cached ? 'ready' : matchesKey ? state.status : 'idle';
  const progressText = matchesKey ? state.progressText : '';
  const progressPercent = cached ? 100 : matchesKey ? state.progressPercent : 0;
  const error = matchesKey ? state.error : null;
  const activeBundle = cached || (matchesKey ? state.bundle : null);

  const cutoutCanvas = useMemo(() => {
    if (!activeBundle || typeof document === 'undefined') return null;
    return buildRefinedCutoutCanvas(activeBundle, {
      edgeTighten: bgSpec.edgeTighten,
      edgeCrispness: bgSpec.edgeCrispness,
      wandTolerance: bgSpec.wandTolerance,
      wandContiguous: bgSpec.wandContiguous,
      wandSeedPoint: bgSpec.wandSeedPoint,
      decontaminateStrength: bgSpec.decontaminateStrength,
      maskStrokes: bgSpec.maskStrokes,
    });
  }, [
    activeBundle,
    bgSpec.edgeTighten,
    bgSpec.edgeCrispness,
    bgSpec.wandTolerance,
    bgSpec.wandContiguous,
    bgSpec.wandSeedPoint,
    bgSpec.decontaminateStrength,
    bgSpec.maskStrokes,
  ]);

  const runRemoval = useCallback(
    async (
      sourceCanvas: HTMLCanvasElement,
      key: string,
      quality: BgEngineQuality
    ): Promise<CutoutMaskBundle | null> => {
      const token = ++runTokenRef.current;
      setState({
        key,
        quality,
        status: 'running',
        progressText: 'Menyiapkan engine pemotong latar...',
        progressPercent: 5,
        error: null,
        bundle: null,
      });

      try {
        const result = await removeBackgroundLocally(sourceCanvas, key, quality, (p) => {
          if (runTokenRef.current !== token) return;
          setState((prev) =>
            prev.key === key && prev.quality === quality
              ? {
                  ...prev,
                  progressText: p.label,
                  progressPercent: Math.max(prev.progressPercent, p.percent),
                }
              : prev
          );
        });

        if (runTokenRef.current !== token) return null;
        setState({
          key,
          quality,
          status: 'ready',
          progressText: 'Latar belakang bersih bebas halo',
          progressPercent: 100,
          error: null,
          bundle: result,
        });
        return result;
      } catch (err) {
        if (runTokenRef.current !== token) return null;
        setState({
          key,
          quality,
          status: 'error',
          progressText: '',
          progressPercent: 0,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal memisahkan latar belakang. Coba mode AI Lokal atau Klasik.',
          bundle: null,
        });
        return null;
      }
    },
    []
  );

  return {
    status,
    progressText,
    progressPercent,
    error,
    cutoutCanvas,
    engineUsed: activeBundle?.engineUsed || bgSpec.engineQuality,
    fallbackReason: activeBundle?.fallbackReason || null,
    runRemoval,
  };
}
