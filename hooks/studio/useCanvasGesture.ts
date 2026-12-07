import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { CropRect, PrivacyBox, StudioEditState, StudioToolId } from '@/lib/studio/core/types';
import type { MaskBrushStroke } from '@/lib/studio/ai/mask-brush';
import { resolveAspectRatio } from '@/lib/studio/passes/geometry-pass';

type DragKind = 'move-crop' | 'nw' | 'ne' | 'sw' | 'se' | 'draw-privacy' | 'mask-brush';

export function useCanvasGesture(options: {
  stageRef: RefObject<HTMLDivElement | null>;
  activeTool: StudioToolId;
  state: StudioEditState;
  sourceSize: { w: number; h: number };
  privacyDrawEnabled: boolean;
  privacyStyle: 'mosaic' | 'blur';
  maskBrushMode: 'erase' | 'restore' | null;
  maskBrushRadius: number;
  wandPickActive?: boolean;
  onPickWandSeed?: (pt: { x: number; y: number }) => void;
  onUpdateState: (updater: (prev: StudioEditState) => StudioEditState, record?: boolean) => void;
  onCommitSnapshot: (snapshot: StudioEditState) => void;
}) {
  const {
    stageRef,
    activeTool,
    state,
    sourceSize,
    privacyDrawEnabled,
    privacyStyle,
    maskBrushMode,
    maskBrushRadius,
    wandPickActive,
    onPickWandSeed,
    onUpdateState,
    onCommitSnapshot,
  } = options;

  const dragRef = useRef<{
    kind: DragKind;
    startX: number;
    startY: number;
    startCrop: CropRect;
    startState: StudioEditState;
    brushId?: string;
  } | null>(null);
  const [draftBox, setDraftBox] = useState<CropRect | null>(null);

  const toNormalized = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const startCropDrag = (kind: Exclude<DragKind, 'draw-privacy' | 'mask-brush'>, e: PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e.clientX, e.clientY);
    dragRef.current = { kind, startX: pt.x, startY: pt.y, startCrop: state.framing.cropRect, startState: state };
  };

  const startStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (activeTool === 'cutout' && wandPickActive && onPickWandSeed) {
      e.stopPropagation();
      const pt = toNormalized(e.clientX, e.clientY);
      onPickWandSeed(pt);
      return;
    }

    if (activeTool === 'cutout' && maskBrushMode) {
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = toNormalized(e.clientX, e.clientY);
      const brushId = `mb-${Date.now()}`;
      const newStroke: MaskBrushStroke = {
        id: brushId,
        mode: maskBrushMode,
        radiusNorm: maskBrushRadius,
        points: [pt],
      };
      dragRef.current = { kind: 'mask-brush', startX: pt.x, startY: pt.y, startCrop: state.framing.cropRect, startState: state, brushId };
      onUpdateState(
        (prev) => ({ ...prev, background: { ...prev.background, maskStrokes: [...prev.background.maskStrokes, newStroke] } }),
        false
      );
      return;
    }

    if (activeTool !== 'privacy' || !privacyDrawEnabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e.clientX, e.clientY);
    dragRef.current = { kind: 'draw-privacy', startX: pt.x, startY: pt.y, startCrop: state.framing.cropRect, startState: state };
    setDraftBox({ x: pt.x, y: pt.y, w: 0.02, h: 0.02 });
  };

  const onPointerMove = (e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = toNormalized(e.clientX, e.clientY);

    if (drag.kind === 'mask-brush' && drag.brushId) {
      onUpdateState(
        (prev) => ({
          ...prev,
          background: {
            ...prev.background,
            maskStrokes: prev.background.maskStrokes.map((s) =>
              s.id === drag.brushId ? { ...s, points: [...s.points, pt] } : s
            ),
          },
        }),
        false
      );
      return;
    }

    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;
    if (drag.kind === 'draw-privacy') {
      setDraftBox({ x: Math.min(drag.startX, pt.x), y: Math.min(drag.startY, pt.y), w: Math.abs(dx), h: Math.abs(dy) });
      return;
    }

    const sc = drag.startCrop;
    const minSize = 0.12;
    let next: CropRect = { ...sc };
    if (drag.kind === 'move-crop') {
      next.x = Math.max(0, Math.min(1 - sc.w, sc.x + dx));
      next.y = Math.max(0, Math.min(1 - sc.h, sc.y + dy));
    } else {
      let left = sc.x, top = sc.y, right = sc.x + sc.w, bottom = sc.y + sc.h;
      if (drag.kind === 'nw' || drag.kind === 'sw') left = Math.min(right - minSize, Math.max(0, sc.x + dx));
      if (drag.kind === 'ne' || drag.kind === 'se') right = Math.max(left + minSize, Math.min(1, sc.x + sc.w + dx));
      if (drag.kind === 'nw' || drag.kind === 'ne') top = Math.min(bottom - minSize, Math.max(0, sc.y + dy));
      if (drag.kind === 'sw' || drag.kind === 'se') bottom = Math.max(top + minSize, Math.min(1, sc.y + sc.h + dy));
      const ratio = resolveAspectRatio(state.framing.aspectPreset, sourceSize.w, sourceSize.h);
      if (ratio) {
        const normRatio = ratio / (sourceSize.w / Math.max(1, sourceSize.h));
        let w = right - left, h = w / normRatio;
        if (top + h > 1) { h = 1 - top; w = h * normRatio; }
        right = Math.min(1, left + Math.max(minSize, w));
        bottom = Math.min(1, top + Math.max(minSize, h));
      }
      next = { x: left, y: top, w: right - left, h: bottom - top };
    }
    onUpdateState((prev) => ({ ...prev, framing: { ...prev.framing, cropRect: next } }), false);
  };

  const onPointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    if (drag.kind === 'draw-privacy' && draftBox && draftBox.w >= 0.03 && draftBox.h >= 0.03) {
      const newBox: PrivacyBox = { id: `pv-${Date.now()}`, x: draftBox.x, y: draftBox.y, w: draftBox.w, h: draftBox.h, style: privacyStyle };
      onUpdateState((prev) => ({ ...prev, privacyRegions: [...prev.privacyRegions, newBox] }));
    } else if (drag.kind !== 'draw-privacy') {
      onCommitSnapshot(drag.startState);
    }
    setDraftBox(null);
  };

  return { draftBox, startCropDrag, startStagePointerDown, onPointerMove, onPointerUp };
}
