import { useEffect, useRef, useState } from 'react';
import { Copy, Minus, RectangleHorizontal, Smartphone, Square, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { getSocket } from '@/core/providers/socket-provider';
import { claimActivity, releaseActivity } from '@/shared/api/user-settings/activity-presence';
import { getCurrentAuthUser } from '@/shared/api/colonies/colonies-api-helpers';
import { AntAppStage } from '@/shared/ui/voice-ant-apps/antapp-stage';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { cn } from '@/shared/utils';
import { useFloatingAntAppStore } from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import type { ColonyChannel } from '@/core/types';

export function FloatingAntAppLayer() {
  const { t } = useTranslation();
  const app = useFloatingAntAppStore((state) => state.app);
  const mode = useFloatingAntAppStore((state) => state.mode);
  const position = useFloatingAntAppStore((state) => state.position);
  const setMode = useFloatingAntAppStore((state) => state.setMode);
  const setPosition = useFloatingAntAppStore((state) => state.setPosition);
  const close = useFloatingAntAppStore((state) => state.close);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );
  const [isPhoneFrame, setIsPhoneFrame] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (!app) return;
    claimActivity('floating-antapp', {
      appId: app.id,
      title: app.title,
      subtitle: t('Mode Mengambang'),
      icon: app.id,
      type: 'app',
    });
    return () => releaseActivity('floating-antapp');
  }, [app, t]);

  if (!app) return null;

  const isMinimized = mode === 'minimized';
  const HEADER_HEIGHT = 48;
  const maxWidth = window.innerWidth - 32;
  const maxHeight = window.innerHeight - 32;
  const contentMaxHeight = Math.max(220, maxHeight - HEADER_HEIGHT);

  const phoneContentHeight = Math.min(640, contentMaxHeight, Math.round((maxWidth * 16) / 9));
  const phoneContentWidth = Math.min(Math.round((phoneContentHeight * 9) / 16), maxWidth);

  const wideContentWidth = Math.min(520, maxWidth, Math.round((contentMaxHeight * 16) / 10));
  const wideContentHeight = Math.min(Math.round((wideContentWidth * 10) / 16), contentMaxHeight);

  const width = isPhoneFrame ? phoneContentWidth : wideContentWidth;
  const height = (isPhoneFrame ? phoneContentHeight : wideContentHeight) + HEADER_HEIGHT;
  const origin = {
    x: Math.min(
      Math.max(8, position?.x ?? window.innerWidth - width - 16),
      window.innerWidth - width - 8,
    ),
    y: Math.min(
      Math.max(8, position?.y ?? window.innerHeight - height - 16),
      window.innerHeight - height - 8,
    ),
  };

  const currentUser = getCurrentAuthUser();
  const currentUserName =
    currentUser?.name ||
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.username ||
    'Pengguna';
  const FloatingAppIcon = resolveValidAppIcon(app);

  const channel: ColonyChannel = {
    id: `floating-${app.id}`,
    name: app.title,
    type: 'text',
    category: 'CHANNELS',
    colonyId: 'standalone',
    description: '',
  };

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (isExpanded) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: origin.x,
      originY: origin.y,
    };
  };

  const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;

    const x = Math.min(
      Math.max(8, drag.originX + event.clientX - drag.startX),
      window.innerWidth - width - 8,
    );
    const y = Math.min(
      Math.max(8, drag.originY + event.clientY - drag.startY),
      window.innerHeight - height - 8,
    );

    setPosition({ x, y });
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  return (
    <div
      style={isExpanded ? undefined : { left: origin.x, top: origin.y, width, height }}
      className={cn(
        'fixed z-[90] flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl',
        isExpanded && 'inset-0 z-[95] rounded-none border-0',
        isMinimized && 'hidden',
      )}
    >
      <div
        className={cn(
          'flex h-12 shrink-0 touch-none items-center gap-2 border-b border-border/70 bg-card px-2',
          !isExpanded && 'cursor-grab active:cursor-grabbing',
        )}
        onPointerDown={(event) => {
          if (event.target instanceof Element && event.target.closest('button')) return;
          handleDragStart(event);
        }}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragEnd}
        onPointerCancel={handleDragEnd}
      >
        <FloatingAppIcon className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground">
          {app.title}
        </span>
        {!isExpanded && (
          <button
            type="button"
            onClick={() => setIsPhoneFrame((value) => !value)}
            className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={isPhoneFrame ? t('Rasio Lebar') : t('Rasio HP')}
          >
            {isPhoneFrame ? (
              <RectangleHorizontal className="size-3.5" />
            ) : (
              <Smartphone className="size-3.5" />
            )}
          </button>
        )}
        {!isMinimized && (
          <button
            type="button"
            onClick={() => setMode('minimized')}
            className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={t('Jalankan di Latar Belakang')}
          >
            <Minus className="size-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => setIsExpanded((value) => !value)}
          className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title={isExpanded ? t('Kembalikan Jendela') : t('Perbesar Jendela')}
        >
          {isExpanded ? <Copy className="size-3.5" /> : <Square className="size-3" />}
        </button>
        <button
          type="button"
          onClick={close}
          className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title={t('Tutup')}
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <AntAppStage
          activeAppId={app.id}
          currentActiveApp={app}
          channel={channel}
          activeColony={null}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={[]}
          totalInCall={1}
          socket={getSocket()}
          onStopAntApp={close}
        />
      </div>
    </div>
  );
}
