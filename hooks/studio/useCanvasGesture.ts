import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import type { CropRect, PrivacyBox, StudioEditState, StudioToolId } from '@/lib/studio/core/types';
import { resolveAspectRatio } from '@/lib/studio/passes/geometry-pass';

type DragKind = 'move-crop' | 'nw' | 'ne' | 'sw' | 'se' | 'draw-privacy';

export function useCanvasGesture(options: {
  stageRef: RefObject<HTMLDivElement | null>;
  activeTool: StudioToolId;
  state: StudioEditState;
  sourceSize: { w: number; h: number };
  privacyDrawEnabled: boolean;
  privacyStyle: 'mosaic' | 'blur';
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
    onUpdateState,
    onCommitSnapshot,
  } = options;

  const dragRef = useRef<{
    kind: DragKind;
    startX: number;
    startY: number;
    startCrop: CropRect;
    startState: StudioEditState;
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

  const startCropDrag = (kind: Exclude<DragKind, 'draw-privacy'>, e: PointerEvent) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e.clientX, e.clientY);
    dragRef.current = {
      kind,
      startX: pt.x,
      startY: pt.y,
      startCrop: state.framing.cropRect,
      startState: state,
    };
  };

  const startStagePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (activeTool !== 'privacy' || !privacyDrawEnabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e.clientX, e.clientY);
    dragRef.current = {
      kind: 'draw-privacy',
      startX: pt.x,
      startY: pt.y,
      startCrop: state.framing.cropRect,
      startState: state,
    };
    setDraftBox({ x: pt.x, y: pt.y, w: 0.02, h: 0.02 });
  };

  const onPointerMove = (e: PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const pt = toNormalized(e.clientX, e.clientY);
    const dx = pt.x - drag.startX;
    const dy = pt.y - drag.startY;

    if (drag.kind === 'draw-privacy') {
      const x = Math.min(drag.startX, pt.x);
      const y = Math.min(drag.startY, pt.y);
      setDraftBox({ x, y, w: Math.abs(dx), h: Math.abs(dy) });
      return;
    }

    const sc = drag.startCrop;
    const minSize = 0.12;
    let next: CropRect = { ...sc };

    if (drag.kind === 'move-crop') {
      next.x = Math.max(0, Math.min(1 - sc.w, sc.x + dx));
      next.y = Math.max(0, Math.min(1 - sc.h, sc.y + dy));
    } else {
      let left = sc.x;
      let top = sc.y;
      let right = sc.x + sc.w;
      let bottom = sc.y + sc.h;

      if (drag.kind === 'nw' || drag.kind === 'sw') left = Math.min(right - minSize, Math.max(0, sc.x + dx));
      if (drag.kind === 'ne' || drag.kind === 'se') right = Math.max(left + minSize, Math.min(1, sc.x + sc.w + dx));
      if (drag.kind === 'nw' || drag.kind === 'ne') top = Math.min(bottom - minSize, Math.max(0, sc.y + dy));
      if (drag.kind === 'sw' || drag.kind === 'se') bottom = Math.max(top + minSize, Math.min(1, sc.y + sc.h + dy));

      const ratio = resolveAspectRatio(state.framing.aspectPreset, sourceSize.w, sourceSize.h);
      if (ratio) {
        const srcRatio = sourceSize.w / Math.max(1, sourceSize.h);
        const normRatio = ratio / srcRatio;
        let w = right - left;
        let h = w / normRatio;
        if (top + h > 1) {
          h = 1 - top;
          w = h * normRatio;
        }
        right = Math.min(1, left + Math.max(minSize, w));
        bottom = Math.min(1, top + Math.max(minSize, h));
      }

      next = { x: left, y: top, w: right - left, h: bottom - top };
    }

    onUpdateState(
      (prev) => ({ ...prev, framing: { ...prev.framing, cropRect: next } }),
      false
    );
  };

  const onPointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;

    if (drag.kind === 'draw-privacy' && draftBox && draftBox.w >= 0.03 && draftBox.h >= 0.03) {
      const newBox: PrivacyBox = {
        id: `pv-${Date.now()}-${Math.round(Math.random() * 999)}`,
        x: draftBox.x,
        y: draftBox.y,
        w: draftBox.w,
        h: draftBox.h,
        style: privacyStyle,
      };
      onUpdateState((prev) => ({
        ...prev,
        privacyRegions: [...prev.privacyRegions, newBox],
      }));
    } else if (drag.kind !== 'draw-privacy') {
      onCommitSnapshot(drag.startState);
    }
    setDraftBox(null);
  };

  return { draftBox, startCropDrag, startStagePointerDown, onPointerMove, onPointerUp };
}
