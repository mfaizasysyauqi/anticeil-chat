import type { ColonyChannel } from '@/core/types';
import { getDmChannelId, saveStoredDmChannels, setClosedDmId } from '@/features/chat/data/chat-defaults';
import { api } from '@/core/network/api';
import { channelsApi } from '@/shared/api/channels/channels-api';
import { translate as t } from '@/core/i18n/index';
import type { UseChatMembersProps } from '@/features/chat/presentation/hooks/chat-members-types';

export function useChatMembersDmActions({
  members,
  currentUser,
  activeChannel,
  channels,
  friendsList,
  setChannels,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
  setIsMobileChannelsOpen,
  setIsMobileMembersOpen,
  requireAuth,
}: UseChatMembersProps) {
  // Start DM handler
  const handleStartDM = (member: any) => {
    if (!member) return;
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleStartDM(member),
        'Mulai Percakapan',
        'Masuk ke Anticeil untuk memulai obrolan langsung.',
      );
      return;
    }
    const dmId = currentUser?.id
      ? getDmChannelId(currentUser.id, member.id)
      : `dm-${member.id}`;
    const dmName =
      member.name || member.username || member.firstName || 'Direct Message';
    setClosedDmId(dmId, false);
    const dmAvatar = member.avatar || (member as any)?.imageUrl || null;
    setChannels((prev) => {
      const existing = prev.find((c) => c.id === dmId);
      const updated = existing
        ? prev.map((c) =>
            c.id === dmId
              ? {
                  ...c,
                  dmUserId: member.id,
                  name: dmName,
                  description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
                  avatar: dmAvatar || c.avatar,
                  recipientAvatar: dmAvatar || c.recipientAvatar,
                }
              : c,
          )
        : [
            {
              id: dmId,
              name: dmName,
              description: t('Percakapan langsung dengan {{name}}', { name: dmName }),
              category: 'DIRECT MESSAGES' as const,
              colonyId: 'anticeil',
              isDirectMessage: true,
              dmUserId: member.id,
              avatar: dmAvatar,
              recipientAvatar: dmAvatar,
              type: 'text' as const,
            },
            ...prev,
          ];
      saveStoredDmChannels(
        updated.filter((c) => c.category === 'DIRECT MESSAGES'),
      );
      return updated;
    });
    // DMs live in Home hub, auto-switch
    setActiveColonyId('anticeil');
    setActiveChannelId(dmId);
    setHomeView('friends');
    setIsMobileChannelsOpen(false);
    setIsMobileMembersOpen(false);
  };

  // Create Group DM handler
  const handleCreateGroupDM = (name: string, memberIds: string[]) => {
    if (!memberIds || memberIds.length === 0) return;
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleCreateGroupDM(name, memberIds),
        t('Buat Obrolan Grup'),
        t('Masuk ke Anticeil untuk membuat obrolan grup.'),
      );
      return;
    }
    const gdmId = `gdm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const allMemberIds = Array.from(
      new Set([...(currentUser?.id ? [currentUser.id] : []), ...memberIds]),
    );

    let gdmName = name?.trim();
    if (!gdmName) {
      const memberNames = allMemberIds
        .map((id) => {
          if (currentUser?.id && id === currentUser.id) return currentUser.name || 'Anda';
          const found =
            members.find((m) => m.id === id) ||
            (friendsList || []).find((f: any) => f.id === id);
          return found?.name || found?.username || id;
        })
        .slice(0, 3)
        .join(', ');
      gdmName = memberNames || 'Grup DM';
    }

    const newGroupChannel: ColonyChannel = {
      id: gdmId,
      name: gdmName,
      description: t('Grup DM dengan {{count}} anggota', { count: allMemberIds.length }),
      category: 'DIRECT MESSAGES',
      colonyId: 'anticeil',
      isDirectMessage: true,
      isGroupDm: true,
      dmUserIds: allMemberIds,
      ownerId: currentUser?.id || 'u1',
      type: 'text',
    };

    setChannels((prev) => {
      const updated = [newGroupChannel, ...prev];
      saveStoredDmChannels(
        updated.filter((c) => c.category === 'DIRECT MESSAGES'),
      );
      return updated;
    });

    // Fullstack: persist group channel to server
    api
      .post('/v1/colony/channels', {
        id: gdmId,
        name: gdmName,
        description: newGroupChannel.description,
        category: 'DIRECT MESSAGES',
        colonyId: 'anticeil',
        isDirectMessage: true,
        isGroupDm: true,
        dmUserIds: allMemberIds,
        ownerId: currentUser?.id || 'u1',
        type: 'text',
      })
      .catch((err) => {
        console.warn('Failed to sync group DM with colony:', err);
      });

    setActiveColonyId('anticeil');
    setActiveChannelId(gdmId);
    setHomeView('friends');
    setIsMobileChannelsOpen(false);
    setIsMobileMembersOpen(false);
  };

  // Add friend to existing Group DM
  const handleAddMemberToGroupDM = (memberId: string) => {
    if (!activeChannel || !activeChannel.isGroupDm || !memberId) return;
    const currentMembers = activeChannel.dmUserIds || [];
    if (currentMembers.includes(memberId)) return;
    const nextMembers = [...currentMembers, memberId];

    setChannels((prev) => {
      const updated = prev.map((c) => {
        if (c.id === activeChannel.id) {
          return {
            ...c,
            dmUserIds: nextMembers,
            description: t('Grup DM dengan {{count}} anggota', { count: nextMembers.length }),
          };
        }
        return c;
      });
      saveStoredDmChannels(
        updated.filter((c) => c.category === 'DIRECT MESSAGES'),
      );
      return updated;
    });

    // Fullstack: persist update to server
    api
      .put(`/v1/colony/channels/${activeChannel.id}`, {
        dmUserIds: nextMembers,
        description: t('Grup DM dengan {{count}} anggota', { count: nextMembers.length }),
      })
      .catch((err) => {
        console.warn('Failed to sync group DM member update with colony:', err);
      });
  };

  // Close / remove DM channel from sidebar
  const handleCloseDM = (dmId: string) => {
    setClosedDmId(dmId, true);
    setChannels((prev) => {
      const updated = prev.filter((c) => c.id !== dmId);
      saveStoredDmChannels(
        updated.filter((c) => c.category === 'DIRECT MESSAGES'),
      );
      return updated;
    });
    if (activeChannel?.id === dmId) {
      setActiveChannelId('');
      setHomeView('friends');
    }
    if (currentUser?.id) {
      channelsApi.markChannelRead(dmId, String(currentUser.id)).then(() => {
        window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
      });
    }
  };

  // Leave a Group DM; if 0 members remain, delete all DB records & local storage for it
  const handleLeaveGroupDM = (dmId: string) => {
    const myId = currentUser?.id ? String(currentUser.id) : '';
    const target =
      channels.find((c) => c.id === dmId) ||
      (activeChannel?.id === dmId ? activeChannel : undefined);
    const knownMembers = Array.isArray(target?.dmUserIds) ? target.dmUserIds : null;
    const remainingIds = (knownMembers || []).filter((id) => String(id) !== myId);

    setChannels((prev) => {
      const updated = prev.filter((c) => c.id !== dmId);
      saveStoredDmChannels(
        updated.filter((c) => c.category === 'DIRECT MESSAGES'),
      );
      return updated;
    });

    if (activeChannel?.id === dmId) {
      setActiveChannelId('');
      setHomeView('friends');
    }

    if (myId) {
      channelsApi.markChannelRead(dmId, myId).then(() => {
        window.dispatchEvent(new CustomEvent('anticeil_unread_counts_dirty'));
      });
    }

    // Remove from pinned friends/DMs if present
    try {
      const pinKey = `anticeil_pinned_friends_${myId || 'guest'}`;
      const rawPins = localStorage.getItem(pinKey);
      if (rawPins) {
        const parsed = JSON.parse(rawPins);
        if (Array.isArray(parsed) && parsed.includes(dmId)) {
          const nextPins = parsed.filter((id: string) => id !== dmId);
          localStorage.setItem(pinKey, JSON.stringify(nextPins));
          window.dispatchEvent(new CustomEvent('anticeil_pinned_friends_updated', { detail: nextPins }));
        }
      }
    } catch {}

    if (knownMembers === null) {
      setClosedDmId(dmId, true);
    } else if (remainingIds.length === 0) {
      // 0 members left: permanently purge messages, local cache, and backend records
      try {
        const rawMsgs = localStorage.getItem('anticeil_colony_messages_v3');
        if (rawMsgs) {
          const parsed = JSON.parse(rawMsgs);
          if (parsed && typeof parsed === 'object' && dmId in parsed) {
            delete parsed[dmId];
            localStorage.setItem('anticeil_colony_messages_v3', JSON.stringify(parsed));
          }
        }
      } catch {}
      setClosedDmId(dmId, false);
      api
        .delete(`/v1/colony/channels/${dmId}?colonyId=anticeil`)
        .catch((err) => {
          console.warn('Failed to delete empty group DM from backend:', err);
        });
    } else {
      setClosedDmId(dmId, true);
      api
        .put(`/v1/colony/channels/${dmId}`, {
          colonyId: 'anticeil',
          dmUserIds: remainingIds,
          description: t('Grup DM dengan {{count}} anggota', { count: remainingIds.length }),
        })
        .catch((err) => {
          console.warn('Failed to update remaining group DM members:', err);
        });
    }
  };

  return {
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
  };
}
