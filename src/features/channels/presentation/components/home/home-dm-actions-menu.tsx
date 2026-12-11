import type { Dispatch, SetStateAction } from 'react';
import { X, MoreVertical, LogOut, UserMinus, ShieldBan, Trash2, Pin, PinOff } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { toast } from 'sonner';
import { friendsApi } from '@/features/friends/data/datasources/friends-api';
import type { ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface HomeDmActionsMenuProps {
  dm: ColonyChannel;
  isGroup: boolean;
  member: ColonyMember | null | undefined;
  otherUserId: string | null;
  pinnedFriendIds: string[];
  setPinnedFriendIds: Dispatch<SetStateAction<string[]>>;
  currentUser?: any;
  onCloseDM?: (id: string) => void;
  onLeaveGroupDM?: (id: string) => void;
  setClearTargetDm: Dispatch<SetStateAction<{ id: string; peerId?: string | null; name: string } | null>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function HomeDmActionsMenu({
  dm,
  isGroup,
  member,
  otherUserId,
  pinnedFriendIds,
  setPinnedFriendIds,
  currentUser,
  onCloseDM,
  onLeaveGroupDM,
  setClearTargetDm,
  t,
}: HomeDmActionsMenuProps) {
  const pinTargetId = isGroup ? dm.id : (member?.id || otherUserId);
  const isPinned = Boolean(pinTargetId && pinnedFriendIds.includes(pinTargetId));

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className="opacity-0 group-hover:opacity-100 data-[state=open]:opacity-100 p-0.5 rounded hover:bg-sidebar hover:text-foreground text-muted-foreground/60 transition-opacity shrink-0 cursor-pointer"
            title={t('Menu Aksi')}
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-48"
          onClick={(e) => e.stopPropagation()}
        >
          {pinTargetId && (
            <DropdownMenuItem
              onClick={async () => {
                if (!isPinned && pinnedFriendIds.length >= 3) {
                  toast.error(t('Maksimal 3 teman atau Group DM yang dapat disematkan.'));
                  return;
                }
                const nextPinned = isPinned
                  ? pinnedFriendIds.filter((id) => id !== pinTargetId)
                  : [pinTargetId, ...pinnedFriendIds];
                setPinnedFriendIds(nextPinned);
                window.dispatchEvent(new CustomEvent('anticeil_pinned_friends_updated', { detail: nextPinned }));
                try {
                  const res = await friendsApi.togglePinFriend(pinTargetId, currentUser?.id);
                  if (Array.isArray(res?.pinnedIds)) setPinnedFriendIds(res.pinnedIds);
                  toast.success(isPinned ? t('Pin dilepas.') : t('Disematkan (Pin).'));
                } catch {}
              }}
              className="gap-2 text-xs cursor-pointer"
            >
              {isPinned ? (
                <PinOff className="w-3.5 h-3.5" />
              ) : (
                <Pin className="w-3.5 h-3.5" />
              )}
              <span>{isPinned ? t('Lepas Pin') : t('Pasang Pin')}</span>
            </DropdownMenuItem>
          )}

          {!isGroup && (member?.id || otherUserId) && (
            <>
              <DropdownMenuItem
                onClick={async () => {
                  const targetId = member?.id || otherUserId!;
                  try {
                    await friendsApi.deleteFriend(targetId, currentUser?.id);
                    toast.success(t('Teman dihapus.'));
                  } catch {
                    toast.error(t('Gagal menghapus teman.'));
                  }
                }}
                className="gap-2 text-xs cursor-pointer"
              >
                <UserMinus className="w-3.5 h-3.5" />
                <span>{t('Remove Friend')}</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={async () => {
                  const targetId = member?.id || otherUserId!;
                  try {
                    await friendsApi.blockUser(targetId);
                    toast.success(t('Pengguna berhasil diblokir'));
                    onCloseDM?.(dm.id);
                  } catch {
                    toast.error(t('Gagal memblokir pengguna'));
                  }
                }}
                className="gap-2 text-xs cursor-pointer"
              >
                <ShieldBan className="w-3.5 h-3.5" />
                <span>{t('Block')}</span>
              </DropdownMenuItem>
            </>
          )}

          {isGroup && (
            <DropdownMenuItem
              onClick={() => {
                if (onLeaveGroupDM) {
                  onLeaveGroupDM(dm.id);
                } else {
                  onCloseDM?.(dm.id);
                }
                toast.success(t('Keluar dari Group DM'));
              }}
              className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t('Keluar dari Group DM')}</span>
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={() =>
              setClearTargetDm({
                id: dm.id,
                peerId: member?.id || otherUserId,
                name: member?.name || member?.username || dm.name || 'DM',
              })
            }
            className="gap-2 text-xs text-destructive focus:text-destructive focus:bg-destructive/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('Hapus Riwayat DM')}</span>
          </DropdownMenuItem>

          {onCloseDM && (
            <DropdownMenuItem
              onClick={() => onCloseDM(dm.id)}
              className="gap-2 text-xs cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('Tutup Percakapan')}</span>
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      {isPinned && (
        <Pin className="w-3 h-3 text-primary shrink-0 rotate-45" />
      )}
    </>
  );
}
