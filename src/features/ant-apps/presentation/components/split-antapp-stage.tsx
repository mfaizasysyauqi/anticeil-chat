import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Columns2, GripHorizontal } from 'lucide-react';
import { clearChannelWatchCache } from '@/shared/ui/voice-ant-apps/hooks/use-youtube-player';
import { useSplitResize } from '@/shared/hooks/use-split-resize';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import {
  resolveAtlasCopilotAlias,
  type AntAppDefinition,
} from '@/shared/contracts/voice/voice-ant-apps';
import { StandaloneAntAppStage } from '@/features/ant-apps/presentation/components/standalone-antapp-stage';
import { SplitAppPicker } from '@/shared/ui/split-app-picker';
import type { AppPaneId } from '@/features/ant-apps/presentation/hooks/use-standalone-antapp';

export interface SplitAntAppStageProps {
  primaryApp: AntAppDefinition;
  secondaryApp: AntAppDefinition | null;
  isSplit: boolean;
  focusedPane: AppPaneId;
  splitPercent: number;
  appList: AntAppDefinition[];
  currentUser?: any;
  socket?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  onFocusPane: (pane: AppPaneId) => void;
  onClosePane: (pane: AppPaneId) => void;
  onOpenSendToChannel: (app: AntAppDefinition) => void;
  onSelectApp: (app: AntAppDefinition) => void;
  onToggleSplit: () => void;
  onSwapPanes: () => void;
  onSplitPercentChange: (percent: number) => void;
}

export function SplitAntAppStage({
  primaryApp,
  secondaryApp,
  isSplit,
  focusedPane,
  splitPercent,
  appList,
  currentUser,
  socket,
  onOpenSidebar,
  horizontalPadding,
  onFocusPane,
  onClosePane,
  onOpenSendToChannel,
  onSelectApp,
  onToggleSplit,
  onSwapPanes,
  onSplitPercentChange,
}: SplitAntAppStageProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingPaneRef = useRef<AppPaneId | null>(null);
  const [draggingPane, setDraggingPane] = useState<AppPaneId | null>(null);
  const [dragOverPane, setDragOverPane] = useState<AppPaneId | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const { isResizing, isDesktopLayout, handleResizeStart } = useSplitResize({
    containerRef,
    onPercentChange: onSplitPercentChange,
  });
  const isCopilotPrimary = resolveAtlasCopilotAlias(primaryApp.id).canonicalId === 'atlas-copilot';

  useEffect(() => {
    screenStreamRef.current = localScreenStream;
  }, [localScreenStream]);

  useEffect(() => {
    return () => {
      screenStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const handleToggleScreenShare = async () => {
    if (localScreenStream) {
      localScreenStream.getTracks().forEach((track) => track.stop());
      setLocalScreenStream(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        setLocalScreenStream(null);
      });
      setLocalScreenStream(stream);
    } catch {}
  };

  const handleClosePane = (pane: AppPaneId) => {
    clearChannelWatchCache();
    onClosePane(pane);
  };

  const handleDragStart = (pane: AppPaneId) => (event: DragEvent<HTMLDivElement>) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', pane);
    draggingPaneRef.current = pane;
    setDraggingPane(pane);
  };

  const handleDragEnd = () => {
    draggingPaneRef.current = null;
    setDraggingPane(null);
    setDragOverPane(null);
  };

  const handleDragOver = (pane: AppPaneId) => (event: DragEvent<HTMLDivElement>) => {
    if (!draggingPaneRef.current || draggingPaneRef.current === pane) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    if (dragOverPane !== pane) setDragOverPane(pane);
  };

  const handleDragLeave = (pane: AppPaneId) => (event: DragEvent<HTMLDivElement>) => {
    const relatedTarget = event.relatedTarget;
    if (relatedTarget instanceof Node && event.currentTarget.contains(relatedTarget)) return;
    if (dragOverPane === pane) setDragOverPane(null);
  };

  const handleDrop = (pane: AppPaneId) => (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const source = draggingPaneRef.current;
    if (source && source !== pane) onSwapPanes();
    draggingPaneRef.current = null;
    setDraggingPane(null);
    setDragOverPane(null);
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex-1 flex flex-col md:flex-row h-full min-h-0 overflow-hidden bg-background',
        isResizing && 'select-none',
      )}
    >
      <div
        className={cn(
          'flex flex-col min-h-0 min-w-0 relative',
          isSplit ? 'shrink-0 grow-0' : 'flex-1',
          dragOverPane === 'primary' && 'ring-2 ring-inset ring-primary/60',
        )}
        style={isSplit ? { flexBasis: `${splitPercent}%` } : undefined}
        onPointerDown={() => onFocusPane('primary')}
        onDragOver={handleDragOver('primary')}
        onDragLeave={handleDragLeave('primary')}
        onDrop={handleDrop('primary')}
      >
        {isSplit && (
          <PaneDragHandle
            isDragging={draggingPane === 'primary'}
            onDragStart={handleDragStart('primary')}
            onDragEnd={handleDragEnd}
          />
        )}
        <StandaloneAntAppStage
          app={primaryApp}
          isSplitMode={isSplit}
          isFocused={isSplit && focusedPane === 'primary'}
          onClose={() => handleClosePane('primary')}
          onOpenSendToChannel={() => onOpenSendToChannel(primaryApp)}
          currentUser={currentUser}
          socket={socket}
          onOpenSidebar={onOpenSidebar}
          horizontalPadding={horizontalPadding}
          onOpenSplit={isSplit ? undefined : onToggleSplit}
          isScreenSharing={Boolean(localScreenStream)}
          screenStream={localScreenStream}
          onToggleScreenShare={handleToggleScreenShare}
        />
        {!isSplit && isCopilotPrimary && (
          <button
            type="button"
            onClick={onToggleSplit}
            title={t('Buka Layar Terbelah')}
            aria-label={t('Buka Layar Terbelah')}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-30 flex h-12 w-5 items-center justify-center rounded-l-lg border border-r-0 border-border bg-card/95 text-muted-foreground shadow-md backdrop-blur transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
          >
            <Columns2 className="size-3" />
          </button>
        )}
      </div>

      {isSplit && (
        <>
          <div
            role="separator"
            aria-orientation={isDesktopLayout ? 'vertical' : 'horizontal'}
            aria-label={t('Ubah Lebar Panel Aplikasi')}
            aria-valuenow={splitPercent}
            aria-valuemin={20}
            aria-valuemax={80}
            tabIndex={0}
            onPointerDown={handleResizeStart}
            onDoubleClick={() => onSplitPercentChange(50)}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 10 : 2;
              const isDecrease = isDesktopLayout ? event.key === 'ArrowLeft' : event.key === 'ArrowUp';
              const isIncrease = isDesktopLayout ? event.key === 'ArrowRight' : event.key === 'ArrowDown';
              if (!isDecrease && !isIncrease) return;
              event.preventDefault();
              onSplitPercentChange(splitPercent + (isIncrease ? step : -step));
            }}
            className={cn(
              'group relative shrink-0 touch-none flex items-center justify-center transition-colors',
              'h-1.5 w-full cursor-row-resize bg-border/70 hover:bg-primary/50',
              'md:h-auto md:w-1.5 md:cursor-col-resize',
              'focus-visible:outline-none focus-visible:bg-primary/50',
              isResizing && 'bg-primary/60',
            )}
          >
            <div className="h-1 w-8 rounded-full bg-muted-foreground/40 group-hover:bg-primary-foreground/70 md:h-8 md:w-1" />
          </div>

          <div
            className={cn(
              'flex-1 flex flex-col min-h-0 min-w-0 relative',
              dragOverPane === 'secondary' && 'ring-2 ring-inset ring-primary/60',
            )}
            onPointerDown={() => onFocusPane('secondary')}
            onDragOver={handleDragOver('secondary')}
            onDragLeave={handleDragLeave('secondary')}
            onDrop={handleDrop('secondary')}
          >
            <PaneDragHandle
              isDragging={draggingPane === 'secondary'}
              onDragStart={handleDragStart('secondary')}
              onDragEnd={handleDragEnd}
            />
            {secondaryApp ? (
              <StandaloneAntAppStage
                app={secondaryApp}
                isSplitMode
                isFocused={focusedPane === 'secondary'}
                onClose={() => handleClosePane('secondary')}
                onOpenSendToChannel={() => onOpenSendToChannel(secondaryApp)}
                currentUser={currentUser}
                socket={socket}
                onOpenSidebar={onOpenSidebar}
                horizontalPadding={horizontalPadding}
                isScreenSharing={Boolean(localScreenStream)}
                screenStream={localScreenStream}
                onToggleScreenShare={handleToggleScreenShare}
              />
            ) : (
              <SplitAppPicker
                apps={appList}
                excludeAppId={primaryApp.id}
                onSelect={onSelectApp}
                onClose={() => handleClosePane('secondary')}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function PaneDragHandle({
  isDragging,
  onDragStart,
  onDragEnd,
}: {
  isDragging: boolean;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      title={t('Tarik untuk menukar panel')}
      aria-label={t('Tarik untuk menukar panel')}
      className={cn(
        'absolute top-1 left-1/2 -translate-x-1/2 z-40 flex h-4 w-12 items-center justify-center rounded-full bg-border/80 text-muted-foreground opacity-60 transition-opacity hover:opacity-100 cursor-grab active:cursor-grabbing',
        isDragging && 'opacity-0',
      )}
    >
      <GripHorizontal className="size-3" />
    </div>
  );
}
