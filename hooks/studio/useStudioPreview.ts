import { useEffect, useState, type RefObject } from 'react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile } from '@/lib/studio/core/domain-profiles';
import { createInitialStudioState } from '@/lib/studio/core/presets';
import type {
  OutputEstimate,
  StudioAssets,
  StudioEditState,
} from '@/lib/studio/core/types';
import { exportCanvasStandardized } from '@/lib/studio/io/webp-exporter';
import { composeStudioCanvas } from '@/lib/studio/passes/compose-render';

const PREVIEW_MAX_EDGE = 1100;

export function useStudioPreview(options: {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  assets: StudioAssets | null;
  state: StudioEditState;
  isComparing: boolean;
  domain: CmsMediaDomain;
  entitySlug: string;
  slot?: string;
  year?: string;
}) {
  const { canvasRef, assets, state, isComparing, domain, entitySlug, slot, year } = options;
  const [estimateState, setEstimateState] = useState<{
    key: string;
    data: OutputEstimate;
  } | null>(null);
  const profile = getDomainStudioProfile(domain, slot);

  useEffect(() => {
    if (!assets || !canvasRef.current) return;

    const rafId = window.requestAnimationFrame(() => {
      if (!canvasRef.current) return;
      const effectiveState = isComparing ? createInitialStudioState('free') : state;
      const activeAssets = isComparing ? { ...assets, cutoutCanvas: null } : assets;
      composeStudioCanvas(canvasRef.current, activeAssets, effectiveState, PREVIEW_MAX_EDGE);
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [assets, state, isComparing, canvasRef]);

  useEffect(() => {
    if (!assets) return;

    let cancelled = false;
    const sourceKey = assets.sourceKey;
    const timer = window.setTimeout(async () => {
      try {
        const exportCanvas = document.createElement('canvas');
        const { width, height } = composeStudioCanvas(
          exportCanvas,
          assets,
          state,
          profile.maxEdgePx
        );
        const hasAlpha = state.background.mode === 'transparent' && Boolean(assets.cutoutCanvas);
        const out = await exportCanvasStandardized(exportCanvas, {
          format: state.output.format,
          qualityPreset: state.output.qualityPreset,
          hasTransparency: hasAlpha,
          baseQuality: profile.defaultWebpQuality,
          domain,
          entitySlug,
          slot,
          year,
        });

        const mini = document.createElement('canvas');
        mini.width = 128;
        mini.height = Math.max(48, Math.round((128 * height) / Math.max(1, width)));
        mini.getContext('2d')?.drawImage(exportCanvas, 0, 0, mini.width, mini.height);

        const savings =
          assets.sourceBytes > 0 ? Math.round((1 - out.bytes / assets.sourceBytes) * 100) : 0;

        if (!cancelled) {
          setEstimateState({
            key: sourceKey,
            data: {
              bytes: out.bytes,
              width: out.width,
              height: out.height,
              mimeType: out.mimeType,
              health: out.health,
              savingsPercent: savings,
              previewDataUrl: mini.toDataURL('image/webp', 0.72),
            },
          });
        }
      } catch {
        // Keep last valid estimate during rapid slider drags.
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [assets, state, profile.maxEdgePx, profile.defaultWebpQuality, domain, entitySlug, slot, year]);

  const estimate =
    assets && estimateState && estimateState.key === assets.sourceKey
      ? estimateState.data
      : null;

  return { estimate, profile };
}
