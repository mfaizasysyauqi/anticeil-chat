import React, { useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import type { OverlayWidgetPosition } from '@/features/overlay/presentation/components/overlay-hud-types';

interface DraggableWidgetCardProps {
  widgetId: string;
  title: string;
  icon: React.ReactNode;
  position: OverlayWidgetPosition;
  opacity: number;
  lockedMode: boolean;
  clickableWhenLocked: boolean;
  onPositionCommit: (widgetId: string, pos: OverlayWidgetPosition) => void;
  headerActions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function DraggableWidgetCard({
  widgetId,
  title,
  icon,
  position,
  opacity,
  lockedMode,
  clickableWhenLocked,
  onPositionCommit,
  headerActions,
  className,
  children,
}: DraggableWidgetCardProps) {
  const [dragPos, setDragPos] = useState<OverlayWidgetPosition | null>(null);
  const startRef = useRef<{ ptrX: number; ptrY: number; origX: number; origY: number } | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const minWidth = LAYOUT_SIZES.OVERLAY_WIDGET_MIN_WIDTH_PX;
  const activePos = dragPos || position;
  const clampedLeft =
    typeof window !== 'undefined'
      ? Math.max(8, Math.min(window.innerWidth - minWidth, activePos.x))
      : activePos.x;
  const clampedTop =
    typeof window !== 'undefined'
      ? Math.max(56, Math.min(window.innerHeight - 140, activePos.y))
      : activePos.y;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lockedMode) return;
    e.preventDefault();
    startRef.current = {
      ptrX: e.clientX,
      ptrY: e.clientY,
      origX: clampedLeft,
      origY: clampedTop,
    };

    const onMove = (ev: PointerEvent) => {
      if (!startRef.current) return;
      const dx = ev.clientX - startRef.current.ptrX;
      const dy = ev.clientY - startRef.current.ptrY;
      setDragPos({
        x: Math.max(8, Math.min(window.innerWidth - minWidth, startRef.current.origX + dx)),
        y: Math.max(56, Math.min(window.innerHeight - 120, startRef.current.origY + dy)),
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!startRef.current) return;
      const dx = ev.clientX - startRef.current.ptrX;
      const dy = ev.clientY - startRef.current.ptrY;
      const finalPos = {
        x: Math.round(Math.max(8, Math.min(window.innerWidth - minWidth, startRef.current.origX + dx))),
        y: Math.round(Math.max(56, Math.min(window.innerHeight - 120, startRef.current.origY + dy))),
      };
      startRef.current = null;
      setDragPos(null);
      onPositionCommit(widgetId, finalPos);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={cardRef}
      data-overlay-region="true"
      style={{
        left: `${clampedLeft}px`,
        top: `${clampedTop}px`,
        opacity: opacity / 100,
      }}
      className={cn(
        'fixed z-[75] rounded-2xl border border-border/80 bg-popover/95 text-popover-foreground backdrop-blur-md shadow-2xl transition-shadow select-none',
        lockedMode
          ? clickableWhenLocked
            ? 'pointer-events-auto'
            : 'pointer-events-none'
          : 'pointer-events-auto ring-1 ring-primary/35',
        className,
      )}
    >
      <div
        onPointerDown={handlePointerDown}
        className={cn(
          'flex items-center justify-between gap-2 px-3 py-2 border-b border-border/50 text-2xs font-bold tracking-wide text-muted-foreground',
          !lockedMode && 'cursor-grab active:cursor-grabbing hover:text-foreground',
        )}
      >
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          {!lockedMode && <GripVertical className="size-3.5 text-muted-foreground/70 shrink-0" />}
          {icon}
          <span className="truncate label-caps">{title}</span>
        </div>
        {headerActions && <div className="flex items-center gap-1 shrink-0">{headerActions}</div>}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}
