import {
  UserPlus,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  Shapes,
  ChevronDown,
  PhoneOff,
  ExternalLink,
  Maximize,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils';
import { DiscordAppDefinition } from '../data/voice-activities';
import { VOICE_BOTTOM_BAR_STYLES } from '../constants';
import { AudioDeviceMenu } from './audio-device-menu';
import { AppsActivityPopover } from '@/features/apps/components/apps-activity-popover';
import type { Colony } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';
import { CallControlsTextChannel } from './call-controls-text-channel';
import { CallSoundboardPopover } from './call-soundboard-popover';
import { CallControlsOptionsMenu } from './call-controls-options-menu';
import { useCallSoundboard } from './hooks/use-call-soundboard';

export interface CallControlsBarProps {
  isTextChannel?: boolean;
  channelId?: string;
  socket?: any;
  participants?: Array<{
    socketId: string;
    userName: string;
    userAvatar?: string | null;
    isSpeaking?: boolean;
  }>;
  currentUser?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserName?: string;
  isSpeakingLocal?: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  activeAppId: string | null;
  currentActiveApp?: DiscordAppDefinition | null;
  isChatOpen?: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onToggleScreenShare: () => void;
  onOpenInvite: () => void;
  onOpenAppLauncher: () => void;
  isAppLauncherOpen?: boolean;
  onAppLauncherOpenChange?: (open: boolean) => void;
  onLaunchApp?: (appId: string) => void;
  onStopActivity?: () => void;
  activeColony?: Colony | null;
  onCopyCallLink?: () => void;
  onEndCall: () => void;
  onTogglePiP: () => void;
  onToggleFullscreen: () => void;
  onToggleChat?: () => void;
}

export function CallControlsBar({
  isTextChannel = false,
  channelId,
  socket,
  participants,
  currentUser,
  currentUserName,
  isSpeakingLocal = false,
  isMuted,
  isVideoOff,
  isScreenSharing,
  activeAppId,
  currentActiveApp,
  isChatOpen = false,
  onToggleMute,
  onToggleVideo,
  onToggleScreenShare,
  onOpenInvite,
  onOpenAppLauncher,
  isAppLauncherOpen = false,
  onAppLauncherOpenChange,
  onLaunchApp,
  onStopActivity,
  activeColony,
  onCopyCallLink: _onCopyCallLink,
  onEndCall,
  onTogglePiP,
  onToggleFullscreen,
  onToggleChat,
}: CallControlsBarProps) {
  const { t } = useTranslation();
  const {
    isSoundboardOpen,
    setIsSoundboardOpen,
    activeSoundPlaying,
    setActiveSoundPlaying,
    colonySounds,
  } = useCallSoundboard({ socket, channelId, currentUser, activeColony });

  if (isTextChannel) {
    return (
      <CallControlsTextChannel
        participants={participants}
        currentUser={currentUser}
        currentUserName={currentUserName}
        isSpeakingLocal={isSpeakingLocal}
        isChatOpen={isChatOpen}
        onToggleChat={onToggleChat}
        onTogglePiP={onTogglePiP}
        onEndCall={onEndCall}
        onToggleFullscreen={onToggleFullscreen}
      />
    );
  }
  return (
    <div className={VOICE_BOTTOM_BAR_STYLES.CONTAINER}>
      <div className="flex items-center justify-start">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onOpenInvite}
                className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
              >
                <UserPlus className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {t('Undang Teman ke Panggilan')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="flex items-center justify-center gap-1.5 sm:gap-3">
        <div className={VOICE_BOTTOM_BAR_STYLES.PILL}>
          <div className="h-9 flex items-center rounded-lg overflow-hidden">
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={cn(
                      'h-9 flex items-center px-2.5 sm:px-3 transition-colors cursor-pointer text-sm font-medium',
                      isMuted ? 'hover:bg-destructive/10' : 'hover:bg-muted/60',
                    )}
                  >
                    {isMuted ? (
                      <MicOff className="w-5 h-5 text-destructive" />
                    ) : (
                      <Mic className="w-5 h-5 text-foreground" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            <AudioDeviceMenu
              type="input"
              onOpenFullSettings={() => window.dispatchEvent(new CustomEvent('anticeil_open_voice_settings'))}
            >
              <button
                type="button"
                aria-label={t('Pilih Perangkat Input Audio')}
                className="h-9 px-1 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            </AudioDeviceMenu>
          </div>

          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleVideo}
                  className={cn(
                    'h-9 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 rounded-lg transition-colors cursor-pointer text-sm font-medium',
                    isVideoOff ? 'hover:bg-destructive/10' : 'hover:bg-muted/60',
                  )}
                >
                  {isVideoOff ? (
                    <VideoOff className="w-5 h-5 text-destructive" />
                  ) : (
                    <Video className="w-5 h-5 text-foreground" />
                  )}
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {isVideoOff ? t('Nyalakan Kamera') : t('Matikan Kamera')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className={VOICE_BOTTOM_BAR_STYLES.PILL_GAP}>
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleScreenShare}
                  className={cn(
                    'h-9 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer hidden md:flex',
                    isScreenSharing
                      ? 'bg-primary/20 text-primary hover:bg-primary/30'
                      : 'text-foreground hover:bg-muted/60',
                  )}
                >
                  {isScreenSharing ? <MonitorOff className="w-5 h-5" /> : <Monitor className="w-5 h-5" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {isScreenSharing ? t('Hentikan Berbagi Layar') : t('Berbagi Layar (Screen Share)')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {onAppLauncherOpenChange && onLaunchApp ? (
            <AppsActivityPopover
              open={isAppLauncherOpen}
              onOpenChange={onAppLauncherOpenChange}
              onLaunchActivity={onLaunchApp}
              activeAppId={activeAppId}
              onStopActivity={onStopActivity}
              activeColony={activeColony}
              side="top"
              align="center"
              trigger={
                <button
                  type="button"
                  title={
                    activeAppId !== null
                      ? t('Aktivitas Aktif ({{title}}) - Menu', { title: currentActiveApp?.title || '' })
                      : t('Mulai Aktivitas (Apps & Games)')
                  }
                  className={cn(
                    'h-9 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer relative hidden md:flex',
                    activeAppId !== null
                      ? 'bg-primary/20 text-primary hover:bg-primary/30'
                      : 'text-foreground hover:bg-muted/60',
                  )}
                >
                  <Shapes className="w-5 h-5" />
                  {activeAppId !== null && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-card" />
                  )}
                </button>
              }
            />
          ) : (
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onOpenAppLauncher}
                    className={cn(
                      'h-9 w-10 items-center justify-center rounded-lg transition-colors cursor-pointer relative hidden md:flex',
                      activeAppId !== null
                        ? 'bg-primary/20 text-primary hover:bg-primary/30'
                        : 'text-foreground hover:bg-muted/60',
                    )}
                  >
                    <Shapes className="w-5 h-5" />
                    {activeAppId !== null && (
                      <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-card" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {activeAppId !== null
                    ? t('Aktivitas Aktif ({{title}}) - Menu', { title: currentActiveApp?.title || '' })
                    : t('Mulai Aktivitas (Apps & Games)')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          <CallSoundboardPopover
            open={isSoundboardOpen}
            onOpenChange={setIsSoundboardOpen}
            channelId={channelId}
            activeColony={activeColony}
            colonySounds={colonySounds}
            activeSoundPlaying={activeSoundPlaying}
            setActiveSoundPlaying={setActiveSoundPlaying}
          />

          <CallControlsOptionsMenu
            isScreenSharing={isScreenSharing}
            activeAppId={activeAppId}
            onToggleScreenShare={onToggleScreenShare}
            onOpenAppLauncher={onOpenAppLauncher}
            onOpenSoundboard={() => setIsSoundboardOpen(true)}
            onOpenInvite={onOpenInvite}
          />
        </div>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onEndCall}
                className={VOICE_BOTTOM_BAR_STYLES.DISCONNECT_BUTTON}
              >
                <PhoneOff className="w-5 h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-bold text-destructive">
              {t('Putus Panggilan')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="flex items-center justify-end gap-1 sm:gap-1.5">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onTogglePiP}
                className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
                title={t('Popout (Picture-in-Picture)')}
              >
                <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {t('Popout (Picture-in-Picture)')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
                title={t('Layar Penuh')}
              >
                <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {t('Layar Penuh')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
