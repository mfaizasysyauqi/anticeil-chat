import { Users, UserRound } from 'lucide-react';
import { TopBarIconButton } from '@/shared/ui/top-bar-action-button';
import { isDesktopViewport } from '@/core/constants/layout';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import type { ColonyChannel } from '@/core/types';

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
        <TopBarIconButton
          active={Boolean(isDmMode && !activeChannel?.isGroupDm ? isDmProfilePopupOpen : showMemberList)}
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
            <UserRound className="size-3.5" />
          ) : (
            <Users className="size-3.5" />
          )}
        </TopBarIconButton>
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
