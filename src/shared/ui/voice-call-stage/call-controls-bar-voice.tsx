import React from 'react';
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  Shapes,
  ChevronDown,
  Circle,
  PhoneOff,
  Square,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import { AudioDeviceMenu } from '@/shared/ui/voice/audio-device-menu.tsx';
import { AppsActivityPopover } from '@/shared/ui/apps-activity-popover';
import type { ColonySound } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { CallSoundboardPopover } from '@/shared/ui/voice/call-soundboard-popover.tsx';
import { CallControlsOptionsMenu } from '@/shared/ui/voice/call-controls-options-menu.tsx';
import type { CallControlsBarProps } from '@/shared/ui/voice-call-stage/call-controls-bar-types';
import { CallControlsBarSideButtons } from '@/shared/ui/voice-call-stage/call-controls-bar-side-buttons';
import { CallControlsBarInvite } from '@/shared/ui/voice-call-stage/call-controls-bar-invite';

type CallControlsBarVoiceBaseProps = Pick<
  CallControlsBarProps,
  | 'channelId'
  | 'activeAppId'
  | 'currentActiveApp'
  | 'isMuted'
  | 'isVideoOff'
  | 'isScreenSharing'
  | 'onToggleMute'
  | 'onToggleVideo'
  | 'onToggleScreenShare'
  | 'onOpenInvite'
  | 'onOpenAppLauncher'
  | 'isAppLauncherOpen'
  | 'onAppLauncherOpenChange'
  | 'onLaunchApp'
  | 'onStopActivity'
  | 'activeColony'
  | 'onEndCall'
  | 'onTogglePiP'
  | 'onToggleFullscreen'
  | 'canRecord'
  | 'isRecording'
  | 'recordingSeconds'
  | 'onToggleRecording'
>;

export interface CallControlsBarVoiceProps extends CallControlsBarVoiceBaseProps {
  soundboard: {
    isSoundboardOpen: boolean;
    setIsSoundboardOpen: React.Dispatch<React.SetStateAction<boolean>>;
    activeSoundPlaying: string | null;
    setActiveSoundPlaying: React.Dispatch<React.SetStateAction<string | null>>;
    colonySounds: ColonySound[];
  };
}

export function CallControlsBarVoice({
  channelId,
  activeAppId,
  currentActiveApp,
  isMuted,
  isVideoOff,
  isScreenSharing,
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
  onEndCall,
  onTogglePiP,
  onToggleFullscreen,
  canRecord = false,
  isRecording = false,
  recordingSeconds = 0,
  onToggleRecording,
  soundboard,
}: CallControlsBarVoiceProps) {
  const { t } = useTranslation();
  const {
    isSoundboardOpen,
    setIsSoundboardOpen,
    activeSoundPlaying,
    setActiveSoundPlaying,
    colonySounds,
  } = soundboard;

  return (
    <div className={VOICE_BOTTOM_BAR_STYLES.CONTAINER}>
      <CallControlsBarInvite onOpenInvite={onOpenInvite} />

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
                      <MicOff className="size-5 text-destructive" />
                    ) : (
                      <Mic className="size-5 text-foreground" />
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
                <ChevronDown className="size-4" />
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
                    <VideoOff className="size-5 text-destructive" />
                  ) : (
                    <Video className="size-5 text-foreground" />
                  )}
                  <ChevronDown className="size-4 text-muted-foreground" />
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
                  {isScreenSharing ? <MonitorOff className="size-5" /> : <Monitor className="size-5" />}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {isScreenSharing ? t('Hentikan Berbagi Layar') : t('Berbagi Layar (Screen Share)')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {onToggleRecording && (
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggleRecording}
                    aria-label={isRecording ? t('Hentikan Rekaman') : t('Rekam Video')}
                    className={cn(
                      'h-9 flex items-center justify-center gap-1.5 rounded-lg px-2 transition-colors cursor-pointer',
                      isRecording
                        ? 'bg-destructive/20 text-destructive hover:bg-destructive/30'
                        : canRecord
                          ? 'text-foreground hover:bg-muted/60'
                          : 'text-muted-foreground hover:bg-muted/60',
                    )}
                  >
                    {isRecording ? (
                      <Square className="size-4 fill-current" />
                    ) : (
                      <Circle className="size-5" />
                    )}
                    {isRecording && (
                      <span className="hidden sm:inline text-xss font-bold tabular-nums">
                        {formatDuration(recordingSeconds)}
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {isRecording ? t('Hentikan Rekaman') : t('Rekam Video')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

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
                  <Shapes className="size-5" />
                  {activeAppId !== null && (
                    <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-card" />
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
                    <Shapes className="size-5" />
                    {activeAppId !== null && (
                      <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-card" />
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
                <PhoneOff className="size-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-bold text-destructive">
              {t('Putus Panggilan')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>

      <CallControlsBarSideButtons onTogglePiP={onTogglePiP} onToggleFullscreen={onToggleFullscreen} />
    </div>
  );
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}
