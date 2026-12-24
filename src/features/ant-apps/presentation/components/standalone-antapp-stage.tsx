import { appPathname } from '@/shared/utils/app-base';
import { useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { ColonyChannel } from '@/core/types';
import {
  resolveInterviewCopilotAlias,
  type AntAppDefinition,
} from '@/shared/contracts/voice/voice-ant-apps';
import { AntAppStage, type AntAppStageProps } from '@/shared/ui/voice-ant-apps/antapp-stage';
import { CallStage } from '@/shared/ui/voice-call-stage/call-stage';
import { MagneticFloatingCollapseButton } from '@/shared/ui/magnetic-floating-collapse-button';
import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { useBadgeTelemetryHeartbeat } from '@/shared/hooks/use-badge-telemetry';
import { AntAppAppBar } from '@/shared/ui/antapp-app-bar';
import { openFloatingAntApp, useFloatingAntAppStore } from '@/features/ant-apps/presentation/stores/floating-antapp-store';
import { antAppSurface } from '@/features/ant-apps/presentation/runtime/antapp-surface';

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

  const sendToFloating = useCallback(() => {
    openFloatingAntApp(app, 'window', `${appPathname()}${window.location.search}`);
    onClose();
  }, [app, onClose]);

  useEffect(() => {
    const tryFloat = () => {
      if (!useFloatingAntAppStore.getState().consumeFloatRequest(app.id)) return;
      sendToFloating();
    };
    tryFloat();
    return useFloatingAntAppStore.subscribe(tryFloat);
  }, [app.id, sendToFloating]);

  const floatingAppId = useFloatingAntAppStore((state) => state.app?.id ?? null);
  const surfaceSlotRef = useRef<HTMLDivElement>(null);
  const isSurfaceShared = !isSplitMode;

  const surfaceProps: AntAppStageProps = {
    activeAppId: app.id,
    currentActiveApp: app,
    channel: standaloneChannel,
    activeColony: null,
    currentUserName,
    currentUser,
    participants: [],
    totalInCall: 1,
    socket: socket || null,
    onStopAntApp: onClose,
    isScreenSharing,
    screenStream,
    onToggleScreenShare,
  };

  useEffect(() => {
    if (!isSurfaceShared) return;
    antAppSurface.publishProps(surfaceProps);
  });

  useEffect(() => {
    if (!isSurfaceShared) return;
    const slot = surfaceSlotRef.current;
    if (!slot) return;
    const token = `page:${app.id}`;
    antAppSurface.adopt(token, slot);
    return () => antAppSurface.release(token);
  }, [isSurfaceShared, app.id, floatingAppId]);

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
      className={cn(
        'flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none relative rounded-none border-0',
        isTheaterMode && 'fixed inset-0 z-50 w-screen h-screen',
      )}
    >
      {isTheaterMode && (
        <MagneticFloatingCollapseButton
          onCollapse={() => setIsTheaterMode(false)}
          tooltipText="Keluar Mode Sinematik (ESC)"
        />
      )}

      {!isTheaterMode && (
        <>
          {focusIndicator}
          <AntAppAppBar
            app={app}
            onClose={onClose}
            onToggleTheaterMode={isSplitMode ? undefined : () => setIsTheaterMode(true)}
            onOpenSplit={onOpenSplit}
            onOpenMobileChannels={onOpenSidebar}
            onFloat={sendToFloating}
            horizontalPadding={horizontalPadding}
          />
        </>
      )}

      <div className="flex-1 min-h-0 w-full h-full flex flex-col overflow-hidden relative rounded-none border-0">
        {isSurfaceShared ? (
          <div
            ref={surfaceSlotRef}
            data-antapp-surface="page"
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          />
        ) : (
          <AntAppStage
            activeAppId={app.id}
            currentActiveApp={app}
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
        )}
      </div>
    </div>
  );
}
