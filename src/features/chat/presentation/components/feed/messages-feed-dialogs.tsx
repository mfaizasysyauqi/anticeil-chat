import React from 'react';
import { Check, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { cn } from '@/shared/utils/index';
import { api } from '@/core/network/api';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

type Translator = (key: string, params?: Record<string, any>) => string;

export function GroupDmInviteDialog({
  open,
  onOpenChange,
  activeChannel,
  friends,
  members,
  currentUser,
  onAddMemberToGroup,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeChannel: ColonyChannel | null;
  friends?: { allFriends?: any[]; [key: string]: any };
  members: any[];
  currentUser: any;
  onAddMemberToGroup?: (memberId: string) => void;
  t: Translator;
}) {
  const [inviteSearchQuery, setInviteSearchQuery] = React.useState('');
  const [selectedInviteFriendId, setSelectedInviteFriendId] = React.useState<string | null>(null);

  const groupMemberIds = React.useMemo(() => activeChannel?.dmUserIds || [], [activeChannel?.dmUserIds]);

  const availableFriendsToAdd = React.useMemo(() => {
    const list =
      friends?.allFriends && friends.allFriends.length > 0
        ? friends.allFriends
        : members || [];
    const q = inviteSearchQuery.trim().toLowerCase();
    return list.filter((m: any) => {
      if (groupMemberIds.includes(m.id)) return false;
      if (currentUser?.id && m.id === currentUser.id) return false;
      if (!q) return true;
      return (
        (m.name || '').toLowerCase().includes(q) ||
        (m.username || '').toLowerCase().includes(q)
      );
    });
  }, [friends?.allFriends, members, groupMemberIds, currentUser?.id, inviteSearchQuery]);

  const handleExecuteInvite = () => {
    if (!selectedInviteFriendId) return;
    if (onAddMemberToGroup) {
      onAddMemberToGroup(selectedInviteFriendId);
    }
    toast.success(t('Teman berhasil ditambahkan ke grup!'));
    setSelectedInviteFriendId(null);
    setInviteSearchQuery('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" className="p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-5 pt-4 pb-2 border-b border-border/40">
          <DialogTitle className="text-sm font-bold text-foreground">
            {t('Invite to Group DM')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-0.5">
            {t('Pilih teman yang ingin Anda undang ke dalam obrolan grup ini.')}
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 py-2.5 border-b border-border/50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={inviteSearchQuery}
              onChange={(e) => setInviteSearchQuery(e.target.value)}
              placeholder={t('Cari teman...')}
              className="h-8 pl-8 text-xs bg-muted/40"
              autoFocus
            />
          </div>
        </div>

        <div className="max-h-[220px] overflow-y-auto px-2 py-1 custom-scrollbar divide-y divide-border/20">
          {availableFriendsToAdd.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {t('Semua teman Anda sudah berada di dalam grup ini.')}
            </div>
          ) : (
            availableFriendsToAdd.map((friend: any) => {
              const isSelected = selectedInviteFriendId === friend.id;
              return (
                <div
                  key={friend.id}
                  onClick={() => setSelectedInviteFriendId(friend.id)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 rounded-md transition-colors cursor-pointer',
                    isSelected ? 'bg-primary/10' : 'hover:bg-muted/60'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CommunityAvatar
                      name={friend.name}
                      imageUrl={friend.avatar || friend.imageUrl}
                      size={28}
                      status={friend.status}
                      showStatus
                    />
                    <span className="text-xs font-semibold text-foreground truncate">
                      {friend.name}
                    </span>
                  </div>
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center transition-colors shrink-0 ml-2',
                      isSelected
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 bg-muted/10">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedInviteFriendId}
            onClick={handleExecuteInvite}
            className="text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-2xs"
          >
            {t('Tambahkan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ClearDmHistoryDialog({
  open,
  onOpenChange,
  activeChannel,
  dmFriend,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeChannel: ColonyChannel | null;
  dmFriend: { id?: string } | null;
  t: Translator;
}) {
  const [isClearingDm, setIsClearingDm] = React.useState(false);

  const handleConfirmClearDmHistory = async () => {
    if (!activeChannel?.id) return;
    setIsClearingDm(true);
    try {
      const qs = dmFriend?.id ? `?peerId=${encodeURIComponent(dmFriend.id)}` : '';
      const res: any = await api.delete(`/v1/colony/channels/${encodeURIComponent(activeChannel.id)}/messages${qs}`);
      const candidateIds = Array.isArray(res?.clearedIds) && res.clearedIds.length > 0 ? res.clearedIds : [activeChannel.id];
      window.dispatchEvent(
        new CustomEvent('anticeil_dm_history_cleared', {
          detail: { channelId: activeChannel.id, candidateIds },
        }),
      );
      onOpenChange(false);
      toast.success(t('Riwayat DM berhasil dihapus.'));
    } catch {
      toast.error(t('Gagal menghapus riwayat DM'));
    } finally {
      setIsClearingDm(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="text-base font-bold flex items-center gap-2 text-destructive">
            <Trash2 className="w-4 h-4" />
            <span>{t('Hapus Riwayat DM')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground leading-relaxed pt-1">
            {t('Seluruh riwayat pesan di percakapan ini akan dihapus untuk Anda dan cache lokal dibersihkan. Lawan bicara tetap dapat melihat riwayatnya kecuali mereka juga menghapusnya.')}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2 pt-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isClearingDm}
            onClick={() => onOpenChange(false)}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isClearingDm}
            onClick={handleConfirmClearDmHistory}
            className="text-xs font-semibold cursor-pointer"
          >
            {isClearingDm ? t('Menghapus...') : t('Hapus Riwayat')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
