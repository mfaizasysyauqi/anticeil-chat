import { useState, useMemo } from 'react';
import { Users, UserPlus, LogOut, X, Shield, MessageSquare } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { NameplateRowPreview } from '@/shared/ui/nameplate-renderer';
import {
  openUserProfilePopup,
  resolveCosmeticMediaUrl,
} from '@/shared/contracts/profile/profile-constants';
import { formatUsername } from '@/shared/utils/index';
import { presenceColor } from '@/shared/utils/presence-color';
import type { ColonyChannel, ColonyMember } from '@/core/types';
import { GroupDmAddMemberDialog } from '@/shared/ui/channels/group-dm-add-member-dialog.tsx';
import { GroupDmLeaveDialog } from '@/shared/ui/channels/group-dm-leave-dialog.tsx';

export interface GroupDmMembersSidebarProps {
  channel: ColonyChannel;
  members: ColonyMember[];
  currentUser: any;
  onAddMember: (memberId: string) => void;
  onLeaveGroup: (channelId: string) => void;
  onStartDM?: (member: ColonyMember) => void;
  onClose?: () => void;
  t?: (key: string) => string;
}

export function GroupDmMembersSidebar({
  channel,
  members,
  currentUser,
  onAddMember,
  onLeaveGroup,
  onStartDM,
  onClose,
  t = (k) => k,
}: GroupDmMembersSidebarProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addSearchQuery, setAddSearchQuery] = useState('');
  const [selectedFriendId, setSelectedFriendId] = useState<string | null>(null);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);
  const [hoveredMemberId, setHoveredMemberId] = useState<string | null>(null);

  // Group members list
  const memberIds = channel.dmUserIds || [];
  const groupMembers = useMemo(() => {
    return memberIds.map((id) => {
      const found = members.find((m) => m.id === id);
      if (found) return found;
      return {
        id,
        name: id === currentUser?.id ? (currentUser?.name || 'Anda') : `Pengguna ${id.slice(0, 4)}`,
        status: 'offline' as const,
      } as ColonyMember;
    });
  }, [memberIds, members, currentUser]);

  // Friends not yet in group
  const availableToAdd = useMemo(() => {
    const q = addSearchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (memberIds.includes(m.id)) return false;
      if (currentUser?.id && m.id === currentUser.id) return false;
      if (!q) return true;
      return (
        (m.name || '').toLowerCase().includes(q) ||
        (m.username || '').toLowerCase().includes(q)
      );
    });
  }, [members, memberIds, currentUser, addSearchQuery]);

  const handleExecuteAdd = () => {
    if (!selectedFriendId) return;
    onAddMember(selectedFriendId);
    setSelectedFriendId(null);
    setAddSearchQuery('');
    setIsAddOpen(false);
  };

  const handleExecuteLeave = () => {
    setIsLeaveConfirmOpen(false);
    onLeaveGroup(channel.id);
  };

  const isOwner = (id: string) => {
    return channel.ownerId ? channel.ownerId === id : id === memberIds[0];
  };

  return (
    <div className="w-full h-full flex flex-col bg-sidebar border-l border-sidebar-border select-none">
      {/* Header */}
      <div className="h-12 px-4 border-b border-sidebar-border flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Users className="size-4 text-muted-foreground shrink-0" />
          <h3 className="text-xs font-bold label-caps text-muted-foreground truncate">
            {t('Anggota Grup')} ({groupMembers.length})
          </h3>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground p-1 rounded transition-colors cursor-pointer"
            title={t('Tutup')}
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {/* Action: Tambah Teman */}
      <div className="p-3 border-b border-sidebar-border">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setIsAddOpen(true)}
          className="w-full text-xs font-semibold flex items-center justify-center gap-2 border-dashed border-sidebar-border hover:border-primary hover:text-primary cursor-pointer h-8"
        >
          <UserPlus className="size-3.5" />
          <span>{t('Tambah Teman')}</span>
        </Button>
      </div>

      {/* Members List */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-1 custom-scrollbar">
        {groupMembers.map((member) => {
          const isMe = currentUser?.id && member.id === currentUser.id;
          const owner = isOwner(member.id);
          const hasNameplate = Boolean(member.nameplate && member.nameplate !== 'none');

          return (
            <div
              key={member.id}
              onMouseEnter={() => setHoveredMemberId(member.id)}
              onMouseLeave={() =>
                setHoveredMemberId((prev) => (prev === member.id ? null : prev))
              }
              className="flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-md hover:bg-accent/40 transition-colors group"
            >
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  openUserProfilePopup({
                    userId: member.id,
                    member,
                    anchor: 'top-right',
                    source: 'member-list',
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openUserProfilePopup({
                      userId: member.id,
                      member,
                      anchor: 'top-right',
                      source: 'member-list',
                    });
                  }
                }}
                className={
                  hasNameplate
                    ? 'min-w-0 flex-1 cursor-pointer'
                    : 'flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer'
                }
              >
                {hasNameplate ? (
                  <NameplateRowPreview
                    nameplateId={member.nameplate}
                    imageUrl={resolveCosmeticMediaUrl(
                      'nameplate',
                      member.nameplate,
                      member.customCosmeticUrls,
                    )}
                    displayName={member.name}
                    userId={member.id}
                    displayNameStyle={member.displayNameStyle}
                    avatarUrl={member.avatar}
                    avatarDecoration={member.avatarDecoration}
                    avatarDecorationUrl={resolveCosmeticMediaUrl(
                      'avatarDecoration',
                      member.avatarDecoration,
                      member.customCosmeticUrls,
                    )}
                    statusColor={presenceColor(member.status)}
                    active={hoveredMemberId === member.id}
                    playMode="on-active"
                  />
                ) : (
                  <>
                    <CommunityAvatar
                      name={member.name}
                      imageUrl={member.avatar}
                      size={28}
                      status={member.status}
                      showStatus
                    />
                    <div className="flex flex-col min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <DisplayNameText
                          name={member.name}
                          userId={member.id}
                          className="text-xs font-semibold text-foreground truncate"
                        />
                        {isMe && (
                          <span className="text-xss text-muted-foreground font-normal">
                            ({t('Anda')})
                          </span>
                        )}
                      </div>
                      <span className="text-xss text-muted-foreground truncate flex items-center gap-1">
                        {owner ? (
                          <span className="inline-flex items-center gap-0.5 text-warning-text font-medium">
                            <Shield className="size-2.5 fill-warning/20" /> {t('Owner')}
                          </span>
                        ) : (
                          member.customStatus ||
                          (member.username ? formatUsername(member.username) : t('Anggota'))
                        )}
                      </span>
                    </div>
                  </>
                )}
              </div>

              {!isMe && onStartDM && (
                <button
                  type="button"
                  onClick={() => onStartDM(member)}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-accent hover:text-foreground text-muted-foreground/70 transition-opacity cursor-pointer shrink-0 ml-1"
                  title={t('Kirim Pesan DM Pribadi')}
                >
                  <MessageSquare className="size-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer: Tinggalkan Grup */}
      <div className="p-3 border-t border-sidebar-border shrink-0 bg-sidebar">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setIsLeaveConfirmOpen(true)}
          className="w-full text-xs font-semibold text-destructive hover:bg-destructive/10 hover:text-destructive flex items-center justify-center gap-2 cursor-pointer h-8"
        >
          <LogOut className="size-3.5" />
          <span>{t('Tinggalkan Grup')}</span>
        </Button>
      </div>

      {/* Dialog: Tambah Teman ke Grup */}
      <GroupDmAddMemberDialog
        isAddOpen={isAddOpen}
        setIsAddOpen={setIsAddOpen}
        addSearchQuery={addSearchQuery}
        setAddSearchQuery={setAddSearchQuery}
        selectedFriendId={selectedFriendId}
        setSelectedFriendId={setSelectedFriendId}
        availableToAdd={availableToAdd}
        handleExecuteAdd={handleExecuteAdd}
        t={t}
      />

      {/* Dialog: Konfirmasi Tinggalkan Grup */}
      <GroupDmLeaveDialog
        open={isLeaveConfirmOpen}
        onOpenChange={setIsLeaveConfirmOpen}
        onConfirm={handleExecuteLeave}
        t={t}
      />
    </div>
  );
}
