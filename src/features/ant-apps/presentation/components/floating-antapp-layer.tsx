import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Maximize2, Minus, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { getSocket } from '@/core/providers/socket-provider';
import { claimActivity, releaseActivity } from '@/shared/api/user-settings/activity-presence';
import { getCurrentAuthUser } from '@/shared/api/colonies/colonies-api-helpers';
import { AntAppStage } from '@/shared/ui/voice-ant-apps/antapp-stage';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import { useFloatingAntAppStore } from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import type { ColonyChannel } from '@/core/types';

export function FloatingAntAppLayer() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useFloatingAntAppStore((state) => state.app);
  const mode = useFloatingAntAppStore((state) => state.mode);
  const position = useFloatingAntAppStore((state) => state.position);
  const restoreHref = useFloatingAntAppStore((state) => state.restoreHref);
  const setMode = useFloatingAntAppStore((state) => state.setMode);
  const setPosition = useFloatingAntAppStore((state) => state.setPosition);
  const requestRestore = useFloatingAntAppStore((state) => state.requestRestore);
  const close = useFloatingAntAppStore((state) => state.close);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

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
  const width = isMinimized ? 256 : Math.min(560, window.innerWidth - 32);
  const height = Math.min(420, window.innerHeight - 32);
  const origin = {
    x: position?.x ?? Math.max(16, window.innerWidth - width - 16),
    y: position?.y ?? Math.max(16, window.innerHeight - (isMinimized ? 64 : height) - 16),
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
      window.innerHeight - (isMinimized ? 64 : height) - 8,
    );

    setPosition({ x, y });
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  const restoreToPage = () => {
    const target = app;
    const href = restoreHref;
    if (target) requestRestore(target);
    close();
    if (href) navigate(href);
  };

  return (
    <div
      style={{ left: origin.x, top: origin.y, width, height: isMinimized ? 'auto' : height }}
      className="fixed z-[90] flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
    >
      <div
        className="flex h-12 shrink-0 touch-none cursor-grab items-center gap-2 border-b border-border/70 bg-card px-2 active:cursor-grabbing"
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
        <button
          type="button"
          onClick={() => (isMinimized ? setMode('window') : restoreToPage())}
          className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title={isMinimized ? t('Buka Jendela') : t('Kembali ke Halaman Aplikasi')}
        >
          <Maximize2 className="size-3.5" />
        </button>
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
          onClick={close}
          className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          title={t('Tutup')}
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div
        className={
          isMinimized
            ? 'hidden'
            : 'flex min-h-0 flex-1 flex-col overflow-hidden'
        }
      >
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
