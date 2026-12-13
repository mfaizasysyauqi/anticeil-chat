const EDGE_MARGIN_PX = 8;
const SNAP_THRESHOLD_PX = 32;

export interface DockPoint {
  x: number;
  y: number;
}

export interface DockViewport {
  width: number;
  height: number;
}

export interface DockStoredState {
  position: DockPoint | null;
  minimized: boolean | null;
}

export interface DockPersistedState {
  position: DockPoint | null;
  minimized: boolean;
}

export const floatingCallDockPosition = {
  clampPoint,
  snapPointToEdges,
  readStoredState,
  persistState,
};

function clampPoint({
  point,
  dockWidth,
  dockHeight,
  viewport,
}: {
  point: DockPoint;
  dockWidth: number;
  dockHeight: number;
  viewport: DockViewport;
}): DockPoint {
  return {
    x: clamp(point.x, EDGE_MARGIN_PX, viewport.width - dockWidth - EDGE_MARGIN_PX),
    y: clamp(point.y, EDGE_MARGIN_PX, viewport.height - dockHeight - EDGE_MARGIN_PX),
  };
}

function snapPointToEdges({
  point,
  dockWidth,
  dockHeight,
  viewport,
}: {
  point: DockPoint;
  dockWidth: number;
  dockHeight: number;
  viewport: DockViewport;
}): DockPoint {
  const right = viewport.width - dockWidth - EDGE_MARGIN_PX;
  const bottom = viewport.height - dockHeight - EDGE_MARGIN_PX;
  return {
    x:
      Math.abs(point.x - EDGE_MARGIN_PX) < SNAP_THRESHOLD_PX
        ? EDGE_MARGIN_PX
        : Math.abs(point.x - right) < SNAP_THRESHOLD_PX
          ? right
          : point.x,
    y:
      Math.abs(point.y - EDGE_MARGIN_PX) < SNAP_THRESHOLD_PX
        ? EDGE_MARGIN_PX
        : Math.abs(point.y - bottom) < SNAP_THRESHOLD_PX
          ? bottom
          : point.y,
  };
}

function readStoredState(storageKey: string, storage: Storage | null): DockStoredState {
  if (!storage) return { position: null, minimized: null };
  try {
    const raw = storage.getItem(storageKey);
    if (!raw) return { position: null, minimized: null };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { position: null, minimized: null };
    const storedPosition = parsed.position;
    const position =
      isRecord(storedPosition) &&
      typeof storedPosition.x === 'number' &&
      typeof storedPosition.y === 'number'
        ? { x: storedPosition.x, y: storedPosition.y }
        : null;
    const minimized = typeof parsed.minimized === 'boolean' ? parsed.minimized : null;
    return { position, minimized };
  } catch {
    return { position: null, minimized: null };
  }
}

function persistState(
  storageKey: string,
  state: DockPersistedState,
  storage: Storage | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(storageKey, JSON.stringify(state));
  } catch {
    return;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
