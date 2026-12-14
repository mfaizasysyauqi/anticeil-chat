import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  floatingCallDockPosition,
  type DockPoint,
  type DockStoredState,
} from '@/shared/ui/voice/floating-call-dock-position';

export interface UseFloatingCallDockOptions {
  storageKey: string;
  defaultMinimized?: boolean;
  dragEnabled: boolean;
}

export interface FloatingCallDockDragHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
}

export interface UseFloatingCallDockResult {
  setRootElement: (element: HTMLDivElement | null) => void;
  position: DockPoint | null;
  minimized: boolean;
  setMinimized: (minimized: boolean) => void;
  isDragging: boolean;
  dragHandlers: FloatingCallDockDragHandlers;
}

interface DragSession {
  pointerId: number;
  startX: number;
  startY: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
  currentPoint: DockPoint;
}

export function useFloatingCallDock({
  storageKey,
  defaultMinimized = false,
  dragEnabled,
}: UseFloatingCallDockOptions): UseFloatingCallDockResult {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const [position, setPosition] = useState<DockPoint | null>(
    () => readStoredDockState(storageKey).position,
  );
  const [minimized, setMinimizedState] = useState<boolean>(
    () => readStoredDockState(storageKey).minimized ?? defaultMinimized,
  );
  const [isDragging, setIsDragging] = useState(false);
  const positionRef = useRef<DockPoint | null>(position);
  const minimizedRef = useRef<boolean>(minimized);

  const setRootElement = useCallback((element: HTMLDivElement | null) => {
    rootRef.current = element;
  }, []);

  const clampCurrentPosition = useCallback(() => {
    const root = rootRef.current;
    if (!root || !positionRef.current) return;
    const rect = root.getBoundingClientRect();
    const next = floatingCallDockPosition.clampPoint({
      point: positionRef.current,
      dockWidth: rect.width,
      dockHeight: rect.height,
      viewport: getViewport(),
    });
    if (next.x !== positionRef.current.x || next.y !== positionRef.current.y) {
      positionRef.current = next;
      setPosition(next);
      floatingCallDockPosition.persistState(
        storageKey,
        { position: next, minimized: minimizedRef.current },
        getStorage(),
      );
    }
  }, [storageKey]);

  useEffect(() => {
    if (!dragEnabled) return;
    clampCurrentPosition();
    window.addEventListener('resize', clampCurrentPosition);
    return () => window.removeEventListener('resize', clampCurrentPosition);
  }, [dragEnabled, clampCurrentPosition]);

  useEffect(() => {
    if (!dragEnabled) return;
    clampCurrentPosition();
  }, [dragEnabled, minimized, clampCurrentPosition]);

  const setMinimized = useCallback(
    (next: boolean) => {
      minimizedRef.current = next;
      setMinimizedState(next);
      floatingCallDockPosition.persistState(
        storageKey,
        { position: positionRef.current, minimized: next },
        getStorage(),
      );
    },
    [storageKey],
  );

  const handlePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!dragEnabled || event.button !== 0) return;
      const root = rootRef.current;
      if (!root) return;
      const rect = root.getBoundingClientRect();
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originX: rect.left,
        originY: rect.top,
        width: rect.width,
        height: rect.height,
        currentPoint: { x: rect.left, y: rect.top },
      };
      root.style.willChange = 'transform';
      event.currentTarget.setPointerCapture(event.pointerId);
      setIsDragging(true);
    },
    [dragEnabled],
  );

  const handlePointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const session = dragRef.current;
    const root = rootRef.current;
    if (!session || !root || session.pointerId !== event.pointerId) return;
    const next = floatingCallDockPosition.clampPoint({
      point: {
        x: session.originX + event.clientX - session.startX,
        y: session.originY + event.clientY - session.startY,
      },
      dockWidth: session.width,
      dockHeight: session.height,
      viewport: getViewport(),
    });
    session.currentPoint = next;
    const dx = next.x - session.originX;
    const dy = next.y - session.originY;
    root.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
  }, []);

  const handlePointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const session = dragRef.current;
      if (!session) return;
      dragRef.current = null;
      const root = rootRef.current;
      if (root) {
        root.style.transform = '';
        root.style.willChange = '';
      }
      setIsDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      const snapped = floatingCallDockPosition.snapPointToEdges({
        point: session.currentPoint,
        dockWidth: session.width,
        dockHeight: session.height,
        viewport: getViewport(),
      });
      positionRef.current = snapped;
      setPosition(snapped);
      floatingCallDockPosition.persistState(
        storageKey,
        { position: snapped, minimized: minimizedRef.current },
        getStorage(),
      );
    },
    [storageKey],
  );

  return {
    setRootElement,
    position,
    minimized,
    setMinimized,
    isDragging,
    dragHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
    },
  };
}

function readStoredDockState(storageKey: string): DockStoredState {
  return floatingCallDockPosition.readStoredState(storageKey, getStorage());
}

function getStorage(): Storage | null {
  return typeof window === 'undefined' ? null : window.localStorage;
}

function getViewport(): { width: number; height: number } {
  return { width: window.innerWidth, height: window.innerHeight };
}
