import { useEffect, useMemo, useState } from 'react';
import type { CmsMediaDomain } from '@/lib/cloudinary/naming';
import { getDomainStudioProfile } from '@/lib/studio/core/domain-profiles';
import type { StudioAssets, StudioToolId, UploadedStudioResult } from '@/lib/studio/core/types';
import { computeCropRectForAspect, getOrientedSourceSize } from '@/lib/studio/passes/geometry-pass';
import { loadSchoolWatermarkLogo, loadStudioSource } from '@/lib/studio/io/image-loader';
import { renderAndExportStudioAssets, uploadStudioBlobToCms } from '@/lib/studio/io/cms-uploader';
import { useStudioHistory } from './useStudioHistory';
import { useBackgroundRemoval } from './useBackgroundRemoval';

interface LoadedEntry {
  sourceRef: File | string;
  data: Omit<StudioAssets, 'cutoutCanvas'>;
}

export function useStudioSession(options: {
  source: File | string;
  domain: CmsMediaDomain;
  entitySlug: string;
  slot?: string;
  year?: string;
  onSaved: (result: UploadedStudioResult) => void;
}) {
  const { source, domain, entitySlug, slot, year, onSaved } = options;
  const profile = getDomainStudioProfile(domain, slot);
  const [activeTool, setActiveTool] = useState<StudioToolId>(profile.defaultTool);
  const [loadedEntry, setLoadedEntry] = useState<LoadedEntry | null>(null);
  const [loadErrState, setLoadErrState] = useState<{ sourceRef: File | string; message: string } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const sourceData = loadedEntry?.sourceRef === source ? loadedEntry.data : null;
  const loadError = loadErrState?.sourceRef === source ? loadErrState.message : null;

  const history = useStudioHistory(profile.defaultAspect, true);
  const bgAi = useBackgroundRemoval(sourceData?.sourceKey || null);

  useEffect(() => {
    let active = true;

    Promise.all([loadStudioSource(source), loadSchoolWatermarkLogo()])
      .then(([loaded, logoImage]) => {
        if (!active) return;
        const rect = computeCropRectForAspect(profile.defaultAspect, loaded.width, loaded.height);
        setLoadErrState(null);
        setLoadedEntry({
          sourceRef: source,
          data: {
            sourceCanvas: loaded.canvas,
            logoImage,
            sourceBytes: loaded.sourceBytes,
            sourceWidth: loaded.width,
            sourceHeight: loaded.height,
            sourceKey: loaded.sourceKey,
          },
        });
        history.reset(profile.defaultAspect);
        history.applyEdit(
          (prev) => ({
            ...prev,
            framing: { ...prev.framing, aspectPreset: profile.defaultAspect, cropRect: rect },
          }),
          false
        );
      })
      .catch((err) => {
        if (!active) return;
        setLoadErrState({
          sourceRef: source,
          message: err instanceof Error ? err.message : 'Gagal membuka foto di Studio.',
        });
      });

    return () => {
      active = false;
    };
    // Keyed strictly on source change so changing target metadata keeps active edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  const assets = useMemo<StudioAssets | null>(() => {
    if (!sourceData) return null;
    return { ...sourceData, cutoutCanvas: bgAi.cutoutCanvas };
  }, [sourceData, bgAi.cutoutCanvas]);

  const runCutout = async () => {
    if (!sourceData) return;
    const cutout = await bgAi.runRemoval(sourceData.sourceCanvas, sourceData.sourceKey);
    if (cutout) {
      history.applyEdit((prev) => ({
        ...prev,
        background: {
          ...prev.background,
          mode: profile.recommendTransparent ? 'transparent' : 'solid',
          colorHex: prev.background.colorHex || '#FFFFFF',
        },
      }));
    }
  };

  const selectAspect = (aspectPreset: typeof history.state.framing.aspectPreset) => {
    if (!sourceData) return;
    const oriented = getOrientedSourceSize(
      sourceData.sourceWidth,
      sourceData.sourceHeight,
      history.state.framing.rotation
    );
    const cropRect = computeCropRectForAspect(aspectPreset, oriented.w, oriented.h);
    history.applyEdit((prev) => ({
      ...prev,
      framing: { ...prev.framing, aspectPreset, cropRect },
    }));
  };

  const downloadOutput = async () => {
    if (!assets) return;
    setSaveError(null);
    try {
      const exported = await renderAndExportStudioAssets(assets, history.state, {
        domain,
        entitySlug,
        slot,
        year,
      });
      const href = URL.createObjectURL(exported.blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = exported.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal menyiapkan unduhan.');
    }
  };

  const saveToCms = async () => {
    if (!assets) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const exported = await renderAndExportStudioAssets(assets, history.state, {
        domain,
        entitySlug,
        slot,
        year,
      });
      const uploaded = await uploadStudioBlobToCms(exported, {
        domain,
        entitySlug,
        slot,
        year,
      });
      onSaved(uploaded);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Gagal mengunggah gambar.');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    profile,
    activeTool,
    setActiveTool,
    assets,
    loadError,
    saveError,
    isSaving,
    history,
    bgAi,
    runCutout,
    selectAspect,
    downloadOutput,
    saveToCms,
  };
}
