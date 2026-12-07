import { useCallback, useState, useSyncExternalStore } from 'react';
import type { CustomColorPreset, ToneSpec } from '@/lib/studio/core/types';
import {
  addCustomPreset,
  getCustomPresetsSnapshot,
  getServerCustomPresetsSnapshot,
  removeCustomPreset,
  subscribeCustomPresets,
} from '@/lib/studio/grading/custom-preset-store';
import { buildStudioPresetJson, parseImportedPresetFile } from '@/lib/studio/grading/preset-parsers';

export function useCustomPresets() {
  const customPresets = useSyncExternalStore(
    subscribeCustomPresets,
    getCustomPresetsSnapshot,
    getServerCustomPresetsSnapshot
  );
  const [importError, setImportError] = useState<string | null>(null);

  const importPresetFiles = useCallback(async (files: FileList | File[]): Promise<CustomColorPreset | null> => {
    const file = files[0];
    if (!file) return null;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseImportedPresetFile(file.name, text);
      return addCustomPreset(parsed);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal mengimpor template grading.');
      return null;
    }
  }, []);

  const saveToneAsPreset = useCallback((rawName: string, tone: ToneSpec): CustomColorPreset => {
    const label = rawName.trim().slice(0, 36) || `Preset Sekolah ${customPresets.length + 1}`;
    const preset: CustomColorPreset = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      kind: 'recipe',
      sourceFormat: 'manual',
      recipe: {
        brightness: tone.brightness,
        shadows: tone.shadows,
        highlights: tone.highlights,
        contrast: tone.contrast,
        vibrance: tone.vibrance,
        saturation: tone.saturation,
        warmth: tone.warmth,
        sharpness: tone.sharpness,
        matteBlacks: 0,
        shadowTint: [0, 0, 0],
        highlightTint: [0, 0, 0],
      },
      createdAt: new Date().toISOString(),
    };
    setImportError(null);
    return addCustomPreset(preset);
  }, [customPresets.length]);

  const exportCustomPreset = useCallback((preset: CustomColorPreset) => {
    const json = buildStudioPresetJson(preset);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${preset.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'preset'}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, []);

  return {
    customPresets,
    importError,
    clearImportError: () => setImportError(null),
    importPresetFiles,
    saveToneAsPreset,
    deleteCustomPreset: removeCustomPreset,
    exportCustomPreset,
  };
}
