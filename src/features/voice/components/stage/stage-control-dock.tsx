import type { Socket } from 'socket.io-client';
import type { ColonyChannel } from '@/chat/chat-types';
import { useTranslation } from '@/core/i18n';
import { Mic, MicOff, Video, VideoOff, Share2, Users, Music, MoreHorizontal, PhoneOff, Hand, ChevronDown, X, Check, Settings, UserPlus, Maximize } from 'lucide-react';
import { VOICE_BOTTOM_BAR_STYLES } from '../../constants';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

export interface StageControlDockProps {
  stageStatus: 'waiting' | 'live';
  channel: ColonyChannel;
  stageTopic: string;
  stageNotifMode: 'all' | 'mentions' | 'muted';
  userRole: 'moderator' | 'speaker' | 'audience';
  socket: Socket | null;
  currentUser: { id?: string; name?: string; imageUrl?: string | null } | null | undefined;
  onDisconnect: (() => void) | undefined;
  toggleMusic: () => void;
  isMusicPlaying: boolean;
  isMuted: boolean;
  isVideoOff: boolean;
  isScreenSharing: boolean;
  isHandRaised: boolean;
  showOwnCamera: boolean;
  showMessagePreviews: boolean;
  handleToggleMute: () => void;
  handleStageToggleVideo: () => void;
  handleToggleScreenShare: () => void;
  handleToggleHandRaise: () => void;
  setIsChangeTopicModalOpen: (open: boolean) => void;
  setIsEndStageModalOpen: (open: boolean) => void;
  setNewTopicInput: (value: string) => void;
  setStageNotifMode: (mode: 'all' | 'mentions' | 'muted') => void;
  setUserRole: (role: 'moderator' | 'speaker' | 'audience') => void;
  setShowOwnCamera: (value: boolean) => void;
  setShowMessagePreviews: (value: boolean) => void;
}

export function StageControlDock({
  stageStatus,
  channel,
  stageTopic,
  stageNotifMode,
  userRole,
  socket,
  currentUser,
  onDisconnect,
  toggleMusic,
  isMusicPlaying,
  isMuted,
  isVideoOff,
  isScreenSharing,
  isHandRaised,
  showOwnCamera,
  showMessagePreviews,
  handleToggleMute,
  handleStageToggleVideo,
  handleToggleScreenShare,
  handleToggleHandRaise,
  setIsChangeTopicModalOpen,
  setIsEndStageModalOpen,
  setNewTopicInput,
  setStageNotifMode,
  setUserRole,
  setShowOwnCamera,
  setShowMessagePreviews,
}: StageControlDockProps) {
  const { t } = useTranslation();
  return (
    <>
          {stageStatus === 'live' && (
          <div className={VOICE_BOTTOM_BAR_STYLES.CONTAINER}>
            {/* Left: Invite to Stage */}
            <div className="flex items-center justify-start">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard) {
                        navigator.clipboard.writeText(window.location.href);
                      }
                      toast.success(t('Link panggung disalin ke clipboard!'));
                    }}
                    className={VOICE_BOTTOM_BAR_STYLES.SIDE_BUTTON}
                    title={t('Undang Teman ke Stage')}
                  >
                    <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="text-xs font-semibold">
                  {t('Undang Teman ke Stage')}
                </TooltipContent>
              </Tooltip>
            </div>

            {/* Center: Controls Pill Group */}
            <div className="flex items-center justify-center gap-1.5 sm:gap-3">
              {/* Pill 1: Audio & Video controls */}
              <div className={VOICE_BOTTOM_BAR_STYLES.PILL}>
                {/* Mic Toggle */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className={cn(
                        VOICE_BOTTOM_BAR_STYLES.BUTTON_TOGGLE,
                        isMuted ? 'text-destructive-text hover:bg-destructive/10' : 'text-foreground hover:bg-muted/60',
                      )}
                    >
                      {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    {isMuted ? t('Nyalakan Mikrofon') : t('Bisukan Mikrofon')}
                  </TooltipContent>
                </Tooltip>

                {/* Video Toggle */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleStageToggleVideo}
                      className={cn(
                        VOICE_BOTTOM_BAR_STYLES.BUTTON_TOGGLE,
                        isVideoOff ? 'text-destructive-text hover:bg-destructive/10' : 'text-foreground hover:bg-muted/60',
                      )}
                    >
                      {isVideoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                      <ChevronDown className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    {!isVideoOff ? t('Matikan Kamera') : t('Nyalakan Kamera')}
                  </TooltipContent>
                </Tooltip>
              </div>

              {/* Pill 2: Tools (Screen, Music, Hands, More) */}
              <div className={VOICE_BOTTOM_BAR_STYLES.PILL_GAP}>
                {/* Share Screen */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={handleToggleScreenShare}
                      className={cn(
                        VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON,
                        'hidden md:flex',
                        isScreenSharing && 'text-primary bg-primary/20',
                      )}
                    >
                      <Share2 className="w-5 h-5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    {isScreenSharing ? t('Hentikan Berbagi Layar') : t('Bagikan Layar')}
                  </TooltipContent>
                </Tooltip>

                {/* Ambient Music Button */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={toggleMusic}
                      className={cn(
                        VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON,
                        'hidden md:flex',
                        isMusicPlaying
                          ? 'bg-success-solid text-success-foreground hover:bg-success-solid/90'
                          : 'text-foreground hover:bg-muted/60',
                      )}
                    >
                      <Music className="w-5 h-5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    {isMusicPlaying ? t('Mute Music') : t('Unmute Music')}
                  </TooltipContent>
                </Tooltip>

                {/* Leave the Stage / Raise Hand */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        if (userRole === 'speaker' || userRole === 'moderator') {
                          toast.info(t('Anda turun dari panggung ke audiens'));
                          setUserRole('audience');
                          socket?.emit('COMMUNITY_STAGE_EVENT', {
                            channelId: channel.id,
                            action: 'STAGE_SPEAKER_DEMOTE',
                            userId: currentUser?.id,
                          });
                        } else {
                          handleToggleHandRaise();
                        }
                      }}
                      className={cn(VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON, 'hidden sm:flex')}
                    >
                      {userRole === 'moderator' || userRole === 'speaker' ? (
                        <Users className="w-5 h-5" />
                      ) : (
                        <Hand className={cn('w-5 h-5', isHandRaised && 'text-warning-text')} />
                      )}
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-semibold">
                    {userRole === 'moderator' || userRole === 'speaker'
                      ? t('Leave the Stage')
                      : isHandRaised
                      ? t('Batal Angkat Tangan')
                      : t('Request to Speak')}
                  </TooltipContent>
                </Tooltip>

                {/* More Options `...` */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className={cn(VOICE_BOTTOM_BAR_STYLES.BUTTON_ICON, 'relative')}
                      aria-label={t('Opsi Lainnya')}
                    >
                      <MoreHorizontal className="w-5 h-5" />
                      {(isScreenSharing || isMusicPlaying || isHandRaised) && (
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
                    {/* Mobile/Compact-Only Options: Leave Stage/Raise Hand, Screen Share, Ambient Music */}
                    <div className="md:hidden space-y-0.5">
                      {/* Leave Stage / Raise Hand (hidden on bar for < sm) */}
                      <div className="sm:hidden">
                        <DropdownMenuItem
                          onClick={() => {
                            if (userRole === 'speaker' || userRole === 'moderator') {
                              toast.info(t('Anda turun dari panggung ke audiens'));
                              setUserRole('audience');
                              socket?.emit('COMMUNITY_STAGE_EVENT', {
                                channelId: channel.id,
                                action: 'STAGE_SPEAKER_DEMOTE',
                                userId: currentUser?.id,
                              });
                            } else {
                              handleToggleHandRaise();
                            }
                          }}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                        >
                          {userRole === 'moderator' || userRole === 'speaker' ? (
                            <>
                              <Users className="w-4 h-4 text-muted-foreground group-hover:text-accent-foreground shrink-0" />
                              <span>{t('Leave the Stage')}</span>
                            </>
                          ) : (
                            <>
                              <Hand className={cn('w-4 h-4 shrink-0', isHandRaised ? 'text-warning-text' : 'text-muted-foreground group-hover:text-accent-foreground')} />
                              <span>{isHandRaised ? t('Batal Angkat Tangan') : t('Request to Speak')}</span>
                            </>
                          )}
                        </DropdownMenuItem>
                      </div>

                      {/* Screen Share */}
                      <DropdownMenuItem
                        onClick={handleToggleScreenShare}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                      >
                        <Share2
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isScreenSharing ? 'text-primary' : 'text-muted-foreground group-hover:text-accent-foreground',
                          )}
                        />
                        <div className="flex items-center justify-between flex-1 min-w-0">
                          <span>{isScreenSharing ? t('Hentikan Berbagi Layar') : t('Bagikan Layar')}</span>
                          {isScreenSharing && (
                            <span className="text-xss bg-primary/20 text-primary px-1.5 py-0.5 rounded font-bold">
                              {t('Aktif')}
                            </span>
                          )}
                        </div>
                      </DropdownMenuItem>

                      {/* Ambient Music */}
                      <DropdownMenuItem
                        onClick={toggleMusic}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors group"
                      >
                        <Music
                          className={cn(
                            'w-4 h-4 shrink-0',
                            isMusicPlaying ? 'text-success-text' : 'text-muted-foreground group-hover:text-accent-foreground',
                          )}
                        />
                        <div className="flex items-center justify-between flex-1 min-w-0">
                          <span>{t('Musik Latar')}</span>
                          {isMusicPlaying && (
                            <span className="text-xss bg-success/20 text-success-text px-1.5 py-0.5 rounded font-bold">
                              {t('Memutar')}
                            </span>
                          )}
                        </div>
                      </DropdownMenuItem>

                      <DropdownMenuSeparator className="bg-border my-1" />
                    </div>

                    <DropdownMenuItem
                      onClick={() => {
                        setNewTopicInput(stageTopic);
                        setIsChangeTopicModalOpen(true);
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      {t('Change the topic')}
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => {
                        const nextMode =
                          stageNotifMode === 'mentions'
                            ? 'all'
                            : stageNotifMode === 'all'
                            ? 'muted'
                            : 'mentions';
                        setStageNotifMode(nextMode);
                        try {
                          localStorage.setItem('anticeil_stage_notif_mode', nextMode);
                        } catch {}
                        toast.success(
                          t(
                            nextMode === 'all'
                              ? 'Notifikasi Stage: Semua Pesan'
                              : nextMode === 'muted'
                              ? 'Notifikasi Stage: Dibisukan'
                              : 'Notifikasi Stage: Hanya @mentions',
                          ),
                        );
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <span>{t('Notification Settings')}</span>
                      <span className="text-xss text-muted-foreground">
                        {stageNotifMode === 'all'
                          ? t('All messages')
                          : stageNotifMode === 'muted'
                          ? t('Muted')
                          : t('Only @mentions')}
                      </span>
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => {
                        const next = !showOwnCamera;
                        setShowOwnCamera(next);
                        try {
                          localStorage.setItem('anticeil_stage_show_own_camera', String(next));
                        } catch {}
                        toast.success(
                          next ? t('Pratinjau kamera Anda ditampilkan') : t('Pratinjau kamera Anda disembunyikan'),
                        );
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <span>{t('Show My Own Camera')}</span>
                      {showOwnCamera && <Check className="w-3.5 h-3.5 text-primary" />}
                    </DropdownMenuItem>

                    <DropdownMenuItem
                      onClick={() => {
                        const next = !showMessagePreviews;
                        setShowMessagePreviews(next);
                        try {
                          localStorage.setItem('anticeil_stage_msg_previews', String(next));
                        } catch {}
                        toast.success(
                          next ? t('Pratinjau pesan diaktifkan') : t('Pratinjau pesan dinonaktifkan'),
                        );
                      }}
                      className="flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <span>{t('Show New Message Previews')}</span>
                      {showMessagePreviews && <Check className="w-3.5 h-3.5 text-primary" />}
                    </DropdownMenuItem>

                    <DropdownMenuSeparator className="bg-border my-1" />

                    <DropdownMenuItem
                      onClick={() => {
                        if (typeof window !== 'undefined') {
                          window.dispatchEvent(
                            new CustomEvent('anticeil_open_user_settings', { detail: { section: 'voice' } }),
                          );
                        }
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium cursor-pointer text-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
                    >
                      <Settings className="w-3.5 h-3.5 text-muted-foreground" />
                      <span>{t('Voice & Video Settings')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {/* Pill 3: Red Disconnect Button with Chevron */}
              <div className="h-11 rounded-xl bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground shadow-md flex items-center overflow-hidden shrink-0 active:scale-95">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      onClick={() => {
                        if (stageStatus === 'live' && (userRole === 'moderator' || userRole === 'speaker')) {
                          setIsEndStageModalOpen(true);
                        } else {
                          onDisconnect?.();
                        }
                      }}
                      className="h-11 px-3.5 sm:px-4 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <PhoneOff className="w-5 h-5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="text-xs font-bold text-destructive">
                    {t('Disconnect Quietly')}
                  </TooltipContent>
                </Tooltip>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="h-11 px-2.5 hover:bg-scrim/25 flex items-center justify-center transition-colors cursor-pointer border-l border-destructive-foreground/25"
                      aria-label={t('Opsi Putus')}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    side="top"
                    sideOffset={12}
                    className="w-56 p-1.5 rounded-xl bg-background border border-border shadow-2xl text-foreground z-50 animate-in fade-in zoom-in-95 duration-150"
                  >
                    <DropdownMenuItem
                      onClick={() => setIsEndStageModalOpen(true)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 cursor-pointer transition-colors"
                    >
                      <X className="w-4 h-4 text-destructive" />
                      <span>{t('End Stage for Everyone')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>

            {/* Right: Fullscreen Utility */}
            <div className="flex items-center justify-end gap-1 sm:gap-1.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => {
                      if (document.fullscreenElement) {
                        document.exitFullscreen().catch(() => {});
                      } else {
                        document.documentElement.requestFullscreen().catch(() => {});
                      }
                    }}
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
            </div>
          </div>
          )}
    </>
  );
}
