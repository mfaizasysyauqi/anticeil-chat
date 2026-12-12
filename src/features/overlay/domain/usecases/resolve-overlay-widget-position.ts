import type { OverlayWidgetPosition } from '@/shared/contracts/overlay/overlay';

const DEFAULT_WIDGET_POSITIONS: Record<string, OverlayWidgetPosition> = {
  voice: { x: 20, y: 76 },
  quickActions: { x: 20, y: 318 },
  chat: { x: 300, y: 76 },
  activity: { x: 300, y: 354 },
  video: { x: 632, y: 76 },
  streams: { x: 632, y: 244 },
};

interface ResolveOverlayWidgetPositionParams {
  widgetId: string;
  savedPositions?: Record<string, OverlayWidgetPosition>;
}

export function resolveOverlayWidgetPosition({
  widgetId,
  savedPositions,
}: ResolveOverlayWidgetPositionParams): OverlayWidgetPosition {
  const saved = savedPositions?.[widgetId];
  if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
    return saved;
  }
  return DEFAULT_WIDGET_POSITIONS[widgetId] || { x: 24, y: 80 };
}
