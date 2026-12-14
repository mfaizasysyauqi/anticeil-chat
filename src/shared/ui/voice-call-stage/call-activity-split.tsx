import { useMemo, useRef, useState, useEffect } from 'react';
import { ArrowLeftRight, Bot, Columns2, X } from 'lucide-react';
import type { Socket } from 'socket.io-client';
import type { Colony, ColonyApp, ColonyChannel } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { useSplitPercent, useSplitResize } from '@/shared/hooks/use-split-resize';
import { normalizeNativeAppId } from '@/shared/contracts/ant-apps/native-apps-registry';
import { ActivityStage } from '@/shared/ui/voice-activities/activity-stage';
import { clearChannelWatchCache } from '@/shared/ui/voice-activities/hooks/use-youtube-player';
import { AppLogo } from '@/shared/ui/app-logo';
import { SplitAppPicker } from '@/shared/ui/split-app-picker';
import { resolveValidAppIcon } from '@/shared/utils/app-icons';
import {
  DISCORD_APPS,
  type DiscordAppDefinition,
  type VoiceAppDefinition,
} from '@/shared/contracts/voice/voice-activities';

const LOCAL_SIDE_STORAGE_KEY = 'anticeil_call_app_split_side';

export interface CallActivitySplitProps {  channel: ColonyChannel;
  activeColony?: Colony | null;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  totalInCall: number;
  socket: Socket | null;
  isScreenSharing?: boolean;
  screenStream?: MediaStream | null;
  onToggleScreenShare?: () => void;
  primaryAppId: string;
  primaryApp: DiscordAppDefinition;
  onStopPrimary: () => void;
  localAppId: string | null;
  onLocalAppChange: (appId: string | null) => void;
}

export function CallActivitySplit({
  channel,
  activeColony,
  currentUserName,
  currentUser,
  participants,
  totalInCall,
  socket,
  isScreenSharing,
  screenStream,
  onToggleScreenShare,
  primaryAppId,
  primaryApp,
  onStopPrimary,
  localAppId,
  onLocalAppChange,
}: CallActivitySplitProps) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [localSide, setLocalSide] = useState<LocalPaneSide>(readStoredLocalSide);
  const { percent: splitPercent, setPercent: setSplitPercent } = useSplitPercent({
    storageKey: 'anticeil_call_app_split_percent',
  });
  const { isResizing, isDesktopLayout, handleResizeStart } = useSplitResize({
    containerRef,
    onPercentChange: setSplitPercent,
  });

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_SIDE_STORAGE_KEY, localSide);
    } catch {}
  }, [localSide]);

  const isLocalFirst = localSide === 'left';

  const localAppList = useMemo(() => buildLocalAppList({ activeColony }), [activeColony]);
  const localApp = localAppId
    ? localAppList.find((app) => app.id === localAppId) ?? null
    : null;
  const isSplit = isPickerOpen || Boolean(localApp);

  const localChannel = useMemo<ColonyChannel>(
    () => ({ ...channel, id: `split-${channel.id}` }),
    [channel],
  );

  useEffect(() => {
    if (localAppId && canonicalAppId(localAppId) === canonicalAppId(primaryAppId)) {
      onLocalAppChange(null);
    }
  }, [localAppId, primaryAppId, onLocalAppChange]);

  const LocalAppIcon = localApp ? resolveValidAppIcon(localApp) : null;

  const handleCloseLocal = () => {
    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: localChannel.id,
      action: 'ACTIVITY_STOP',
      payload: {},
    });
    clearChannelWatchCache(localChannel.id);
    onLocalAppChange(null);
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden relative',
        isResizing && 'select-none',
      )}
    >
      <div
        className={cn(
          'flex flex-col min-h-0 min-w-0 relative',
          isSplit && !isLocalFirst ? 'shrink-0 grow-0' : 'flex-1',
        )}
        style={
          isSplit
            ? { order: isLocalFirst ? 3 : 1, flexBasis: isLocalFirst ? undefined : `${splitPercent}%` }
            : undefined
        }
      >
        <ActivityStage
          key={primaryAppId}
          activeAppId={primaryAppId}
          currentActiveApp={primaryApp}
          channel={channel}
          activeColony={activeColony}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
          totalInCall={totalInCall}
          socket={socket}
          onStopActivity={onStopPrimary}
          isScreenSharing={isScreenSharing}
          screenStream={screenStream}
          onToggleScreenShare={onToggleScreenShare}
        />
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
            style={{ order: 2 }}
            onPointerDown={handleResizeStart}
            onDoubleClick={() => setSplitPercent(50)}
            onKeyDown={(event) => {
              const step = event.shiftKey ? 10 : 2;
              const isDecrease = isDesktopLayout ? event.key === 'ArrowLeft' : event.key === 'ArrowUp';
              const isIncrease = isDesktopLayout ? event.key === 'ArrowRight' : event.key === 'ArrowDown';
              if (!isDecrease && !isIncrease) return;
              event.preventDefault();
              setSplitPercent(splitPercent + (isIncrease ? step : -step));
            }}
            className={cn(
              'group relative shrink-0 touch-none flex items-center justify-center transition-colors z-10',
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
              'flex flex-col min-h-0 min-w-0',
              isLocalFirst ? 'shrink-0 grow-0' : 'flex-1',
            )}
            style={{ order: isLocalFirst ? 1 : 3, flexBasis: isLocalFirst ? `${splitPercent}%` : undefined }}
          >
            {localApp && LocalAppIcon ? (
              <>
                <div className="h-10 shrink-0 flex items-center gap-2 px-3 border-b border-sidebar-border bg-background/95">
                  <AppLogo
                    icon={LocalAppIcon}
                    logoUrl={localApp.logoUrl}
                    title={localApp.title}
                    iconColor={localApp.iconColor}
                    className="size-5 rounded-md"
                    paddingClassName={localApp.logoUrl ? 'p-0' : 'p-1'}
                  />
                  <span className="text-xs font-bold text-foreground truncate">{localApp.title}</span>
                  <span className="shrink-0 rounded-full border border-border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {t('Lokal')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setLocalSide((side) => (side === 'left' ? 'right' : 'left'))}
                    className="ml-auto size-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    aria-label={t('Tukar Sisi Panel')}
                    title={t('Tukar Sisi Panel')}
                  >
                    <ArrowLeftRight className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseLocal}
                    className="size-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                    aria-label={t('Tutup Panel')}
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
                <ActivityStage
                  key={`local-${localApp.id}`}
                  activeAppId={localApp.id}
                  currentActiveApp={localApp}
                  channel={localChannel}
                  activeColony={activeColony}
                  currentUserName={currentUserName}
                  currentUser={currentUser}
                  participants={participants}
                  totalInCall={totalInCall}
                  socket={socket}
                  onStopActivity={handleCloseLocal}
                  isScreenSharing={isScreenSharing}
                  screenStream={screenStream}
                  onToggleScreenShare={onToggleScreenShare}
                />
              </>
            ) : (
              <SplitAppPicker
                apps={localAppList}
                excludeAppId={canonicalAppId(primaryAppId)}
                onSelect={(app) => {
                  onLocalAppChange(app.id);
                  setIsPickerOpen(false);
                }}
                onClose={() => setIsPickerOpen(false)}
              />
            )}
          </div>
        </>
      )}

      {!isSplit && (
        <button
          type="button"
          onClick={() => setIsPickerOpen(true)}
          title={t('Buka Layar Terbelah')}
          aria-label={t('Buka Layar Terbelah')}
          className="absolute right-0 top-1/2 -translate-y-1/2 z-30 flex h-12 w-5 items-center justify-center rounded-l-lg border border-r-0 border-border bg-card/95 text-muted-foreground shadow-md backdrop-blur transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
        >
          <Columns2 className="size-3" />
        </button>
      )}
    </div>
  );
}

function canonicalAppId(appId: string): string {
  const normalized = normalizeNativeAppId(appId) || appId;
  if (normalized === 'youtube') return 'watch-together';
  if (normalized === 'platform' || normalized === 'flow') return 'anticeil-flow';
  return normalized;
}

function buildLocalAppList({ activeColony }: { activeColony?: Colony | null }): VoiceAppDefinition[] {
  const nativeApps = DISCORD_APPS.filter((app) => app.id !== 'screenshare');
  const colonyApps = (activeColony?.installedApps ?? [])
    .filter((app) => app.enabled !== false)
    .map((app) => colonyAppToVoiceApp(app));
  const existingIds = new Set(nativeApps.map((app) => app.id));
  return [...nativeApps, ...colonyApps.filter((app) => !existingIds.has(app.id))];
}

function colonyAppToVoiceApp(app: ColonyApp): VoiceAppDefinition {
  return {
    id: app.id,
    title: app.name,
    developer: app.author || 'Colony Bot',
    category: mapColonyCategory(app.category),
    bannerGradient: 'from-primary via-accent-indigo to-surface-elevated',
    iconBg: 'bg-primary/10 border border-primary/20',
    iconColor: 'text-primary',
    icon: Bot,
    tagline: app.description || 'Colony App',
    description: app.description || '',
    accentColor: 'hsl(var(--primary))',
    badge: app.badge,
    isVerified: app.verified,
  };
}

function mapColonyCategory(category?: string): VoiceAppDefinition['category'] {
  const normalized = String(category || '').toLowerCase();
  if (normalized.includes('game')) return 'game';
  if (normalized.includes('entertain') || normalized.includes('media')) return 'entertainment';
  if (normalized.includes('dev') || normalized.includes('tool')) return 'dev';
  return 'productivity';
}

function readStoredLocalSide(): LocalPaneSide {
  try {
    return localStorage.getItem(LOCAL_SIDE_STORAGE_KEY) === 'left' ? 'left' : 'right';
  } catch {
    return 'right';
  }
}

type LocalPaneSide = 'left' | 'right';
