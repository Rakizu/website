import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function useCanvasViewport(options: {
  canBrushShortcut: boolean;
  onStepBrushRadius: (delta: number) => void;
}) {
  const { canBrushShortcut, onStepBrushRadius } = options;
  const [viewZoom, setViewZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [splitCompare, setSplitCompare] = useState(false);
  const [splitRatio, setSplitRatio] = useState(0.5);
  const [spacePressed, setSpacePressed] = useState(false);

  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const fitToScreen = useCallback(() => {
    setViewZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  const zoomBy = useCallback((delta: number) => {
    setViewZoom((z) => {
      const next = Number(clamp(z + delta, 0.5, 3).toFixed(2));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const handleWheel = useCallback((e: WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.14 : -0.14;
    setViewZoom((z) => {
      const next = Number(clamp(z + step, 0.5, 3).toFixed(2));
      if (next <= 1) setPan({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const startPanDrag = useCallback((e: PointerEvent<HTMLDivElement>): boolean => {
    if (!spacePressed && e.button !== 1) return false;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
    return true;
  }, [spacePressed, pan.x, pan.y]);

  const movePanDrag = useCallback((e: PointerEvent<HTMLDivElement>): boolean => {
    const drag = panDragRef.current;
    if (!drag) return false;
    setPan({ x: drag.origX + (e.clientX - drag.startX), y: drag.origY + (e.clientY - drag.startY) });
    return true;
  }, []);

  const endPanDrag = useCallback((): boolean => {
    if (!panDragRef.current) return false;
    panDragRef.current = null;
    return true;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget(e.target)) return;
      if (e.code === 'Space' && !e.repeat) {
        setSpacePressed(true);
      } else if (e.key === '0' && !e.ctrlKey && !e.metaKey) {
        fitToScreen();
      } else if (e.key === '\\') {
        setSplitCompare((v) => !v);
      } else if (canBrushShortcut && e.key === '[') {
        onStepBrushRadius(-0.005);
      } else if (canBrushShortcut && e.key === ']') {
        onStepBrushRadius(0.005);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
        panDragRef.current = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [canBrushShortcut, fitToScreen, onStepBrushRadius]);

  return {
    viewZoom,
    pan,
    splitCompare,
    splitRatio,
    spacePressed,
    setSplitCompare,
    setSplitRatio,
    fitToScreen,
    zoomBy,
    handleWheel,
    startPanDrag,
    movePanDrag,
    endPanDrag,
  };
}
