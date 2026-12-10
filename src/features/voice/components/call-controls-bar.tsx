import React from 'react';
import {
  UserPlus,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Monitor,
  MonitorOff,
  Shapes,
  Sparkles,
  MoreHorizontal,
  PhoneOff,
  ExternalLink,
  Maximize,
  ChevronDown,
  MessageSquare,
  LogOut,
} from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from '@/components/ui/popover';
import { CommunityAvatar } from '@/features/chat/components/chat-avatar';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { getSocket } from '@/providers/socket-provider';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { toast } from 'sonner';
import { DiscordAppDefinition } from '../data/voice-activities';
import { VOICE_BOTTOM_BAR_STYLES } from '../constants';
import { AudioDeviceMenu } from './audio-device-menu';
import { AppsActivityPopover } from '@/features/apps/components/apps-activity-popover';
import { playPreviewSound } from '@/features/user-settings/utils/sound-preview';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import type { Colony, ColonySound } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';

const SOUNDBOARD_EFFECTS = [
  { id: 'airhorn', name: 'Airhorn', emoji: '📢', desc: 'Hype horn' },
  { id: 'quack', name: 'Bebek Quack', emoji: '🦆', desc: 'Konyol' },
  { id: 'tada', name: 'Ta-da!', emoji: '🎉', desc: 'Perayaan' },
  { id: 'bonk', name: 'Bonk', emoji: '🔨', desc: 'Pukulan kartun' },
  { id: 'applause', name: 'Tepuk Tangan', emoji: '👏', desc: 'Sorak tepuk' },
  { id: 'cricket', name: 'Jangkrik', emoji: '🦗', desc: 'Hening' },
  { id: 'chime', name: 'Chime Ding', emoji: '🔔', desc: 'Notifikasi' },
];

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
  const [isSoundboardOpen, setIsSoundboardOpen] = React.useState(false);
  const [activeSoundPlaying, setActiveSoundPlaying] = React.useState<string | null>(null);
  const [colonySounds, setColonySounds] = React.useState<ColonySound[]>([]);

  React.useEffect(() => {
    if (!activeColony?.id) {
      setColonySounds([]);
      return;
    }
    let mounted = true;
    colonyApi
      .getServerSounds(activeColony.id)
      .then((res) => {
        if (mounted && Array.isArray(res)) {
          setColonySounds(res.filter((s) => !String(s.id).startsWith('def_')));
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [activeColony?.id]);

  React.useEffect(() => {
    const sock = socket || getSocket();
    if (!sock) return;
    const handleSoundboardPlay = (data: any) => {
      if (!data) return;
      if (channelId && data.channelId && data.channelId !== channelId) return;
      if (currentUser?.id && data.playedBy && data.playedBy === currentUser.id) return;
      const type = data.soundType || data.soundId || 'chime';
      void playPreviewSound(type, {
        isSoundboard: true,
        url: data.url || null,
        volumeOverride: typeof data.volume === 'number' ? data.volume : undefined,
      });
      setActiveSoundPlaying(data.soundId || type);
      setTimeout(() => setActiveSoundPlaying(null), 700);
      toast.info(
        t('{{emoji}} {{name}} diputar di room', {
          emoji: data.emoji || '🔊',
          name: data.name || 'Soundboard',
        }),
        { duration: 1800 },
      );
    };
    sock.on('COMMUNITY_SOUNDBOARD_PLAY', handleSoundboardPlay);
    sock.on('COMMUNITY_SOUNDBOARD_PLAYED', handleSoundboardPlay);
    return () => {
      sock.off('COMMUNITY_SOUNDBOARD_PLAY', handleSoundboardPlay);
      sock.off('COMMUNITY_SOUNDBOARD_PLAYED', handleSoundboardPlay);
    };
  }, [socket, channelId, currentUser?.id]);
  if (isTextChannel) {
    return (
      <div
        className={cn(
          'h-16 shrink-0 w-full grid grid-cols-[auto_1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center bg-background select-none z-20',
          CHANNEL_HORIZONTAL_PADDING,
        )}
      >
        {/* Left: Foto profile peserta (Discord style: no extra border, hover shows username) */}
        <div className="flex items-center justify-start gap-1.5">
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="cursor-pointer inline-flex shrink-0">
                  <CommunityAvatar
                    name={currentUserName || t('You')}
                    imageUrl={currentUser?.imageUrl}
                    size={36}
                    showStatus={false}
                    className={cn(
                      'shrink-0 aspect-square rounded-full transition-all',
                      isSpeakingLocal && 'ring-2 ring-success ring-offset-2 ring-offset-background',
                    )}
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {currentUserName || t('You')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {participants?.map((p) => (
            <TooltipProvider key={p.socketId} delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="cursor-pointer inline-flex shrink-0">
                    <CommunityAvatar
                      name={p.userName}
                      imageUrl={p.userAvatar}
                      size={36}
                      showStatus={false}
                      className={cn(
                        'shrink-0 aspect-square rounded-full transition-all',
                        p.isSpeaking && 'ring-2 ring-success ring-offset-2 ring-offset-background',
                      )}
                    />
                  </div>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {p.userName}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          ))}
        </div>

        {/* Center: Menu simpel cuma show chat, minimize activity, sama leave chat */}
        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
          <div className="h-11 bg-card rounded-xl flex items-center px-1.5 gap-1 border border-border/60 shadow-md shrink-0">
            {/* 1. Show Chat */}
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onToggleChat || onTogglePiP}
                    className={cn(
                      'h-9 w-9 rounded-lg transition-colors flex items-center justify-center cursor-pointer active:scale-95',
                      isChatOpen
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted/80',
                    )}
                    title={isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan')}
                  >
                    <MessageSquare className="w-5 h-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {isChatOpen ? t('Sembunyikan Obrolan') : t('Tampilkan Obrolan')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* 2. Minimize Activity */}
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onTogglePiP}
                    className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
                    title={t('Perkecil Aktivitas')}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {t('Perkecil Aktivitas')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            {/* 3. Leave Chat / Activity (Red button with door/exit icon) */}
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onEndCall}
                    className="h-9 px-3 rounded-lg bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 ml-0.5"
                    title={t('Tinggalkan Aktivitas')}
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-bold text-destructive">
                  {t('Tinggalkan Aktivitas')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>

        {/* Right: Pop out & Layar Penuh tetap dipertahankan */}
        <div className="flex items-center justify-end gap-1 sm:gap-1.5">
          {/* Popout / Picture in Picture */}
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onTogglePiP}
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer flex items-center justify-center shrink-0"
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

          {/* Fullscreen */}
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleFullscreen}
                  className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer flex items-center justify-center shrink-0"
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
  return (
    <div className={VOICE_BOTTOM_BAR_STYLES.CONTAINER}>
      {/* Left: Invite Friends / Add to Call */}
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

      {/* Center: Controls Pill Group with Strict Consistent h-11 Height */}
      <div className="flex items-center justify-center gap-1.5 sm:gap-3">
        {/* Pill 1: Audio & Video Controls */}
        <div className={VOICE_BOTTOM_BAR_STYLES.PILL}>
          {/* Mic Toggle & Device Menu */}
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

          {/* Video Toggle Button */}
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

        {/* Pill 2: Media, Activities & Extra Actions */}
        <div className={VOICE_BOTTOM_BAR_STYLES.PILL_GAP}>
          {/* Screen Share Button (Desktop only: hidden md:flex) */}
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

          {/* Activities Button (Desktop only: hidden md:flex, reusable Discord-style Popover) */}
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

          {/* Soundboard Popover */}
          <Popover open={isSoundboardOpen} onOpenChange={setIsSoundboardOpen}>
            <TooltipProvider delayDuration={150}>
              <Tooltip>
                <TooltipTrigger asChild>
                  <PopoverTrigger asChild>
                    <button
                      type="button"
                      className={cn(
                        "h-9 w-10 items-center justify-center rounded-lg text-foreground hover:bg-muted/60 transition-colors cursor-pointer hidden md:flex",
                        isSoundboardOpen && "bg-muted text-primary"
                      )}
                      aria-label={t('Soundboard')}
                    >
                      <Sparkles className="w-5 h-5" />
                    </button>
                  </PopoverTrigger>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {t('Soundboard & Efek Suara')}
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>

            <PopoverContent
              side="top"
              align="center"
              sideOffset={14}
              className="w-80 p-3 bg-card border border-border shadow-2xl rounded-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between pb-1.5 border-b border-border/50">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span className="text-xs font-bold text-foreground">{t('Soundboard Suara')}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
                    {t('{{count}} Efek', { count: SOUNDBOARD_EFFECTS.length + colonySounds.length })}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 max-h-56 overflow-y-auto custom-scrollbar pr-0.5">
                  {colonySounds.map((cs) => {
                    const isPlaying = activeSoundPlaying === cs.id;
                    return (
                      <button
                        key={cs.id}
                        type="button"
                        onClick={() => {
                          setActiveSoundPlaying(cs.id);
                          void playPreviewSound(cs.soundType || cs.id, {
                            isSoundboard: true,
                            url: cs.url || null,
                            volumeOverride: typeof cs.volume === 'number' ? cs.volume : 1,
                          });
                          if (channelId && !channelId.startsWith('standalone-')) {
                            api
                              .post(`/v1/channels/${encodeURIComponent(channelId)}/soundboard`, {
                                soundId: cs.id,
                                soundType: cs.soundType || 'audio',
                                name: cs.name,
                                emoji: cs.emoji || '🔊',
                                url: cs.url || null,
                                volume: cs.volume ?? 1,
                                hubId: activeColony?.id,
                              })
                              .catch(() => {});
                          }
                          toast.success(t('Memainkan efek {{name}}!', { name: cs.name }), { duration: 1500 });
                          setTimeout(() => setActiveSoundPlaying(null), 700);
                        }}
                        className={cn(
                          "flex items-center gap-2 p-2 rounded-xl text-left border transition-all cursor-pointer group",
                          isPlaying
                            ? "bg-primary/20 border-primary shadow-xs ring-1 ring-primary"
                            : "bg-muted/40 hover:bg-muted/80 border-border/60 hover:border-primary/40"
                        )}
                      >
                        <span className="text-xl shrink-0 group-hover:scale-110 transition-transform">
                          {cs.emoji || '🔊'}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{cs.name}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{t('Colony')}</p>
                        </div>
                      </button>
                    );
                  })}
                  {SOUNDBOARD_EFFECTS.map((snd) => {
                    const isPlaying = activeSoundPlaying === snd.id;
                    return (
                      <button
                        key={snd.id}
                        type="button"
                        onClick={() => {
                          setActiveSoundPlaying(snd.id);
                          void playPreviewSound(snd.id, { isSoundboard: true });
                          if (channelId && !channelId.startsWith('standalone-')) {
                            api
                              .post(`/v1/channels/${encodeURIComponent(channelId)}/soundboard`, {
                                soundId: snd.id,
                                soundType: snd.id,
                                name: snd.name,
                                emoji: snd.emoji,
                                hubId: activeColony?.id,
                              })
                              .catch(() => {});
                          }
                          toast.success(t('Memainkan efek {{name}}!', { name: t(snd.name) }), { duration: 1500 });
                          setTimeout(() => setActiveSoundPlaying(null), 700);
                        }}
                        className={cn(
                          "flex items-center gap-2 p-2 rounded-xl text-left border transition-all cursor-pointer group",
                          isPlaying
                            ? "bg-primary/20 border-primary shadow-xs ring-1 ring-primary"
                            : "bg-muted/40 hover:bg-muted/80 border-border/60 hover:border-primary/40"
                        )}
                      >
                        <span className="text-xl shrink-0 group-hover:scale-110 transition-transform">
                          {snd.emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">{t(snd.name)}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{t(snd.desc)}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {/* More Options (...) Button - Always visible, contains all extra controls on Mobile */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="h-9 w-10 flex items-center justify-center rounded-lg text-foreground hover:bg-muted/60 transition-colors cursor-pointer relative"
                aria-label={t('Opsi Lainnya')}
              >
                <MoreHorizontal className="w-5 h-5" />
                {/* On mobile: show indicator if screen sharing or activity is active */}
                {(isScreenSharing || activeAppId !== null) && (
                  <span className="md:hidden absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-card" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="center"
              side="top"
              sideOffset={12}
              className="w-56 p-1.5 rounded-xl bg-background border border-border shadow-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
            >
              {/* Mobile-Only Options: Screen Share, Activity, Soundboard */}
              <div className="md:hidden space-y-0.5">
                <DropdownMenuItem
                  onClick={onToggleScreenShare}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                >
                  {isScreenSharing ? (
                    <>
                      <MonitorOff className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-primary font-semibold">{t('Hentikan Berbagi Layar')}</span>
                    </>
                  ) : (
                    <>
                      <Monitor className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
                      <span>{t('Berbagi Layar (Screen Share)')}</span>
                    </>
                  )}
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={onOpenAppLauncher}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                >
                  <Shapes
                    className={cn(
                      'w-4 h-4 shrink-0',
                      activeAppId !== null ? 'text-primary' : 'text-muted-foreground group-hover:text-accent-foreground',
                    )}
                  />
                  <div className="flex items-center justify-between flex-1 min-w-0">
                    <span>{t('Aktivitas & Games')}</span>
                    {activeAppId !== null && (
                      <span className="text-[10px] bg-primary/20 text-primary px-1.5 py-0.5 rounded font-bold">
                        {t('Aktif')}
                      </span>
                    )}
                  </div>
                </DropdownMenuItem>

                <DropdownMenuItem
                  onClick={() => setIsSoundboardOpen(true)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                >
                  <Sparkles className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
                  <span>{t('Soundboard & Efek Suara')}</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className="my-1 bg-border" />
              </div>

              {/* General Options for All Screen Sizes */}
              <DropdownMenuItem
                onClick={onOpenInvite}
                className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
              >
                <UserPlus className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
                <span>{t('Undang Teman ke Panggilan')}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Pill 3: Red Squircle Disconnect Call Button */}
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

      {/* Right: Popout (PiP) & Fullscreen Controls - Aligned Right, Visible on Mobile & Desktop */}
      <div className="flex items-center justify-end gap-1 sm:gap-1.5">
        {/* Popout / Picture in Picture */}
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

        {/* Fullscreen */}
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
