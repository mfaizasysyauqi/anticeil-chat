import { useRef, useState } from 'react';
import { Maximize2, Minimize2, Minus, X } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel } from '@/core/types';
import {
  resolveInterviewCopilotAlias,
  type AntAppDefinition,
} from '@/shared/contracts/voice/voice-ant-apps';
import { AntAppStage } from '@/shared/ui/voice-ant-apps/antapp-stage';
import { CallStage } from '@/shared/ui/voice-call-stage/call-stage';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useBadgeTelemetryHeartbeat } from '@/shared/hooks/use-badge-telemetry';
import { AntAppAppBar } from '@/shared/ui/antapp-app-bar';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';

export interface StandaloneAntAppStageProps {
  app: AntAppDefinition;
  onClose: () => void;
  onOpenSendToChannel?: () => void;
  currentUser?: any;
  socket?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  isSplitMode?: boolean;
  isFocused?: boolean;
  onOpenSplit?: () => void;
  isScreenSharing?: boolean;
  screenStream?: MediaStream | null;
  onToggleScreenShare?: () => void;
}

export function StandaloneAntAppStage({
  app,
  onClose,
  onOpenSendToChannel: _onOpenSendToChannel,
  currentUser,
  socket,
  onOpenSidebar,
  horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
  isSplitMode = false,
  isFocused = false,
  onOpenSplit,
  isScreenSharing = false,
  screenStream = null,
  onToggleScreenShare,
}: StandaloneAntAppStageProps) {
  const { t } = useTranslation();
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isPiP, setIsPiP] = useState(false);
  const [floatingMode, setFloatingMode] = useState<'docked' | 'minimized' | 'window'>('docked');
  const [floatPos, setFloatPos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(
    null,
  );

  const FloatingAppIcon = resolveValidAppIcon(app);
  const isFloating = floatingMode !== 'docked';
  const isMinimized = floatingMode === 'minimized';
  const floatingWidth = isMinimized
    ? 256
    : Math.min(560, typeof window !== 'undefined' ? window.innerWidth - 32 : 560);
  const floatingHeight = Math.min(
    420,
    typeof window !== 'undefined' ? window.innerHeight - 32 : 420,
  );

  const resolveOrigin = () => ({
    x: floatPos?.x ?? Math.max(16, window.innerWidth - floatingWidth - 16),
    y: floatPos?.y ?? Math.max(16, window.innerHeight - (isMinimized ? 64 : floatingHeight) - 16),
  });

  const floatingStyle: React.CSSProperties | undefined = isFloating
    ? {
        left: resolveOrigin().x,
        top: resolveOrigin().y,
        width: floatingWidth,
        height: isMinimized ? 'auto' : floatingHeight,
      }
    : undefined;

  const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const origin = resolveOrigin();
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
      window.innerWidth - floatingWidth - 8,
    );
    const y = Math.min(
      Math.max(8, drag.originY + event.clientY - drag.startY),
      window.innerHeight - (isMinimized ? 64 : floatingHeight) - 8,
    );

    setFloatPos({ x, y });
  };

  const handleDragEnd = () => {
    dragRef.current = null;
  };

  const canonicalAppId = resolveInterviewCopilotAlias(app.id).canonicalId || app.id;
  const isVoiceStageStandalone =
    canonicalAppId === 'interview-copilot' || canonicalAppId === 'live-dub';

  useBadgeTelemetryHeartbeat({
    active: Boolean(app?.id),
    kind: 'game',
    gameName: app?.title || app?.id,
    appId: app?.id,
  });

  const currentUserName =
    currentUser?.name ||
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.username ||
    'You';

  const standaloneChannel: ColonyChannel = {
    id: `standalone-${app.id}`,
    name: app.title,
    type: isVoiceStageStandalone ? 'voice' : 'text',
    category: 'CHANNELS',
    colonyId: 'standalone',
    description: t('Sesi Standalone {{app}}', { app: app.title }),
  };

  const focusIndicator = isFocused ? (
    <div className="h-0.5 w-full shrink-0 bg-primary" aria-hidden />
  ) : null;

  if (isVoiceStageStandalone) {
    return (
      <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none relative rounded-none border-0">
        {focusIndicator}
        <CallStage
          channel={standaloneChannel}
          activeColony={null}
          currentUser={currentUser}
          isPlusOrAbove={true}
          socket={socket || null}
          isCallActive={true}
          isPiP={isPiP}
          initialAppId={app.id}
          onTogglePiP={() => setIsPiP((p) => !p)}
          onEndCall={onClose}
          onOpenMobileChannels={onOpenSidebar}
        />
      </div>
    );
  }

  return (
    <div
      style={floatingStyle}
      className={cn(
        'flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none relative rounded-none border-0',
        isTheaterMode && 'fixed inset-0 z-50 w-screen h-screen',
        isFloating && 'fixed z-[80] flex-none rounded-xl border border-border shadow-2xl',
      )}
    >
      {/* Floating magnetic snap-to-edge collapse button when in theater mode */}
      {isTheaterMode && (
        <MagneticFloatingCollapseButton
          onCollapse={() => setIsTheaterMode(false)}
          tooltipText="Keluar Mode Sinematik (ESC)"
        />
      )}

      {/* ── Standalone App Bar (h-12) - Hidden in Theater Mode ────────────────── */}
      {!isTheaterMode && !isFloating && (
        <>
          {focusIndicator}
          <AntAppAppBar
            app={app}
            onClose={onClose}
            onToggleTheaterMode={isSplitMode ? undefined : () => setIsTheaterMode(true)}
            onOpenSplit={onOpenSplit}
            onOpenMobileChannels={onOpenSidebar}
            onMinimize={() => setFloatingMode('minimized')}
            onFloat={() => setFloatingMode('window')}
            horizontalPadding={horizontalPadding}
          />
        </>
      )}

      {/* ── Floating header (draggable) ───────────────────── */}
      {isFloating && (
        <div
          className="flex h-12 shrink-0 touch-none cursor-grab items-center gap-2 border-b border-border/70 bg-card px-2 active:cursor-grabbing"
          onPointerDown={(event) => {
            if (event.target instanceof HTMLElement && event.target.closest('button')) return;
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
            onClick={() => setFloatingMode(isMinimized ? 'window' : 'docked')}
            className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={isMinimized ? t('Buka Jendela') : t('Kembalikan ke Layar Penuh')}
          >
            {isMinimized ? (
              <Maximize2 className="size-3.5" />
            ) : (
              <Minimize2 className="size-3.5" />
            )}
          </button>
          {!isMinimized && (
            <button
              type="button"
              onClick={() => setFloatingMode('minimized')}
              className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title={t('Jalankan di Latar Belakang')}
            >
              <Minus className="size-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            title={t('Tutup')}
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* ── Main AntApp Stage Body ────────────────────────── */}
      <div
        className={cn(
          'flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden relative rounded-none border-0',
          isMinimized && 'hidden',
        )}
      >
        <AntAppStage
          activeAppId={app.id}
          currentActiveApp={app as any}
          channel={standaloneChannel}
          activeColony={null}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={[]}
          totalInCall={1}
          socket={socket || null}
          onStopAntApp={onClose}
          isScreenSharing={isScreenSharing}
          screenStream={screenStream}
          onToggleScreenShare={onToggleScreenShare}
        />
      </div>
    </div>
  );
}
