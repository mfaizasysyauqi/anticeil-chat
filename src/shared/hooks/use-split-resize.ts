import React, { useCallback, useEffect, useRef, useState } from 'react';

export function useSplitResize({
  containerRef,
  onPercentChange,
}: UseSplitResizeParams) {
  const [isResizing, setIsResizing] = useState(false);
  const isDesktopLayout = useIsDesktopLayout();
  const onPercentChangeRef = useRef(onPercentChange);
  useEffect(() => {
    onPercentChangeRef.current = onPercentChange;
  });

  const handleResizeStart = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = containerRef.current;
    if (!container) return;
    const handle = event.currentTarget;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {}
    setIsResizing(true);

    const onPointerMove = (moveEvent: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const percent = isDesktopLayout
        ? ((moveEvent.clientX - rect.left) / rect.width) * 100
        : ((moveEvent.clientY - rect.top) / rect.height) * 100;
      onPercentChangeRef.current(percent);
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      try {
        handle.releasePointerCapture(upEvent.pointerId);
      } catch {}
      setIsResizing(false);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return { isResizing, isDesktopLayout, handleResizeStart };
}

export function useSplitPercent({
  storageKey,
  min = 20,
  max = 80,
  initial = 50,
}: UseSplitPercentParams) {
  const [percent, setPercentState] = useState<number>(() =>
    readStoredPercent({ storageKey, min, max, initial }),
  );

  const setPercent = useCallback(
    (value: number) => {
      setPercentState(clampPercent({ value, min, max, fallback: initial }));
    },
    [min, max, initial],
  );

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(percent));
    } catch {}
  }, [storageKey, percent]);

  return { percent, setPercent };
}

function useIsDesktopLayout(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia('(min-width: 768px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const handleChange = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, []);

  return isDesktop;
}

function clampPercent({
  value,
  min,
  max,
  fallback,
}: {
  value: number;
  min: number;
  max: number;
  fallback: number;
}): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function readStoredPercent({
  storageKey,
  min,
  max,
  initial,
}: {
  storageKey: string;
  min: number;
  max: number;
  initial: number;
}): number {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return initial;
    return clampPercent({ value: Number.parseInt(raw, 10), min, max, fallback: initial });
  } catch {
    return initial;
  }
}

export interface UseSplitResizeParams {
  containerRef: React.RefObject<HTMLElement | null>;
  onPercentChange: (percent: number) => void;
}

export interface UseSplitPercentParams {
  storageKey: string;
  min?: number;
  max?: number;
  initial?: number;
}
