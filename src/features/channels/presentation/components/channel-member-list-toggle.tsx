import { Users, UserRound } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { isDesktopViewport } from '@/core/constants/layout';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

type ChannelMemberListToggleProps = {
  activeChannel: ColonyChannel | null;
  isDmMode: boolean;
  isDmProfilePopupOpen: boolean;
  showMemberList: boolean;
  setShowMemberList: (show: boolean) => void;
  onOpenMobileMembers: () => void;
  t: (key: string, params?: Record<string, any>) => string;
};

export function ChannelMemberListToggle({
  activeChannel,
  isDmMode,
  isDmProfilePopupOpen,
  showMemberList,
  setShowMemberList,
  onOpenMobileMembers,
  t,
}: ChannelMemberListToggleProps) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (isDmMode && !activeChannel?.isGroupDm) {
              window.dispatchEvent(new CustomEvent('anticeil:toggle-dm-profile'));
              return;
            }
            if (!isDesktopViewport()) {
              onOpenMobileMembers();
            } else {
              setShowMemberList(!showMemberList);
            }
          }}
          className={cn(
            'h-8 w-8 transition-colors cursor-pointer',
            (isDmMode && !activeChannel?.isGroupDm ? isDmProfilePopupOpen : showMemberList)
              ? 'text-foreground bg-accent'
              : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
          )}
          title={
            activeChannel?.isGroupDm
              ? showMemberList
                ? t('Sembunyikan Anggota Grup')
                : t('Tampilkan Anggota Grup')
              : isDmMode
              ? isDmProfilePopupOpen
                ? t('Sembunyikan Profil Pengguna')
                : t('Tampilkan Profil Pengguna')
              : showMemberList
              ? t('Sembunyikan Daftar Anggota')
              : t('Tampilkan Daftar Anggota')
          }
          aria-label={
            activeChannel?.isGroupDm
              ? showMemberList
                ? t('Sembunyikan Anggota Grup')
                : t('Tampilkan Anggota Grup')
              : isDmMode
              ? isDmProfilePopupOpen
                ? t('Sembunyikan Profil Pengguna')
                : t('Tampilkan Profil Pengguna')
              : showMemberList
              ? t('Sembunyikan Daftar Anggota')
              : t('Tampilkan Daftar Anggota')
          }
        >
          {isDmMode && !activeChannel?.isGroupDm ? (
            <UserRound className="w-5 h-5" />
          ) : (
            <Users className="w-5 h-5" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
        {activeChannel?.isGroupDm
          ? showMemberList
            ? t('Sembunyikan Anggota Grup')
            : t('Tampilkan Anggota Grup')
          : isDmMode
          ? isDmProfilePopupOpen
            ? t('Sembunyikan Profil Pengguna')
            : t('Tampilkan Profil Pengguna')
          : showMemberList
          ? t('Sembunyikan Daftar Anggota')
          : t('Tampilkan Daftar Anggota')}
      </TooltipContent>
    </Tooltip>
  );
}
