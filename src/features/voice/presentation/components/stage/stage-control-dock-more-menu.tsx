import { MoreHorizontal, Users, Hand, Share2, Music, Settings, Check } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { VOICE_BOTTOM_BAR_STYLES } from '@/shared/contracts/voice/constants.ts';
import type { StageControlDockProps } from '@/features/voice/presentation/components/stage/stage-control-dock-types';

export type StageControlDockMoreMenuProps = Pick<
  StageControlDockProps,
  | 'stageTopic'
  | 'stageNotifMode'
  | 'userRole'
  | 'socket'
  | 'channel'
  | 'currentUser'
  | 'showOwnCamera'
  | 'showMessagePreviews'
  | 'isScreenSharing'
  | 'isMusicPlaying'
  | 'isHandRaised'
  | 'setIsChangeTopicModalOpen'
  | 'setNewTopicInput'
  | 'setStageNotifMode'
  | 'setUserRole'
  | 'setShowOwnCamera'
  | 'setShowMessagePreviews'
  | 'handleToggleHandRaise'
  | 'handleToggleScreenShare'
  | 'toggleMusic'
>;

export function StageControlDockMoreMenu({
  stageTopic,
  stageNotifMode,
  userRole,
  socket,
  channel,
  currentUser,
  showOwnCamera,
  showMessagePreviews,
  isScreenSharing,
  isMusicPlaying,
  isHandRaised,
  setIsChangeTopicModalOpen,
  setNewTopicInput,
  setStageNotifMode,
  setUserRole,
  setShowOwnCamera,
  setShowMessagePreviews,
  handleToggleHandRaise,
  handleToggleScreenShare,
  toggleMusic,
}: StageControlDockMoreMenuProps) {
  const { t } = useTranslation();

  return (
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
  );
}
