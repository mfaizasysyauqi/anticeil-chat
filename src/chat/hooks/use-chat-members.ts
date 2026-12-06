import { useMemo, useEffect } from 'react';
import type { ColonyChannel, ColonyMember, ColonyRole, Colony } from '../chat-types';
import { getDmChannelId, saveStoredDmChannels, setClosedDmId } from '../chat-defaults';
import { api } from '@/lib/api';
import { translate as t } from '@/core/i18n';

export interface UseChatMembersProps {
  members: ColonyMember[];
  currentUser: any;
  activeColony: Colony | null;
  activeChannel: ColonyChannel | null;
  isHome: boolean;
  friendsList: any[];
  setChannels: React.Dispatch<React.SetStateAction<ColonyChannel[]>>;
  setActiveColonyId: (id: string) => void;
  setActiveChannelId: (id: string) => void;
  setHomeView: (view: any) => void;
  setIsMobileChannelsOpen: (open: boolean) => void;
  setIsMobileMembersOpen: (open: boolean) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function useChatMembers({
  members,
  currentUser,
  activeColony,
  activeChannel,
  isHome,
  friendsList,
  setChannels,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
  setIsMobileChannelsOpen,
  setIsMobileMembersOpen,
  requireAuth,
}: UseChatMembersProps) {
  const currentUserName =
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.email?.split('@')[0] ||
    'Pengguna Anticeil';

  const displayMembers: ColonyMember[] = useMemo(() => {
    const isOwner = activeColony?.role === 'owner';
    const isAdmin = activeColony?.role === 'admin';
    const list = members.map((m) => {
      if (m.id === currentUser?.id || m.email === currentUser?.email) {
        return {
          ...m,
          username: m.username || currentUser?.username || null,
          role: isOwner
            ? ('owner' as ColonyRole)
            : isAdmin
              ? ('admin' as ColonyRole)
              : (m.role || 'member'),
          roleLabel: isOwner ? 'Pemilik' : isAdmin ? 'Admin' : undefined,
        };
      }
      return m;
    });

    if (
      currentUser &&
      !list.some(
        (m) => m.id === currentUser.id || m.email === currentUser.email,
      )
    ) {
      const currentRole: ColonyRole = isOwner
        ? 'owner'
        : isAdmin
          ? 'admin'
          : 'member';
      const currentLabel = isOwner ? 'Pemilik' : isAdmin ? 'Admin' : undefined;
      list.unshift({
        id: currentUser.id,
        name:
          `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() ||
          currentUser.email,
        email: currentUser.email,
        username: currentUser.username || null,
        avatar: currentUser.imageUrl ?? null,
        role: currentRole,
        roleLabel: currentLabel,
        platformRole: currentUser.platformRole,
        status: 'online',
        customStatus: undefined,
      });
    }
    return list;
  }, [members, currentUser, activeColony]);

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
  };

  // Leave a Group DM; if 0 members remain, delete all DB records & local storage for it
  const handleLeaveGroupDM = (dmId: string) => {
    const myId = currentUser?.id ? String(currentUser.id) : '';
    let remainingIds: string[] = [];

    setChannels((prev) => {
      const target = prev.find((c) => c.id === dmId);
      const currentIds = Array.isArray(target?.dmUserIds) ? target.dmUserIds : [];
      remainingIds = currentIds.filter((id) => String(id) !== myId);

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

    if (remainingIds.length === 0) {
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

  // Comprehensive directory of all known members (friends + server members + current user + message authors)
  const allKnownMembers = useMemo(() => {
    const map = new Map<string, ColonyMember>();
    members.forEach((m) => map.set(m.id, m));
    displayMembers.forEach((m) => map.set(m.id, m));
    friendsList.forEach((f) => {
      const existing = map.get(f.id);
      map.set(f.id, {
        id: f.id,
        name: f.name || existing?.name || 'Member',
        email: f.email || existing?.email || '',
        avatar: f.avatar || existing?.avatar || null,
        username: f.username || existing?.username || null,
        role: existing?.role || 'member',
        status: (f.status as any) || existing?.status || 'online',
      });
    });

    // Also populate with authors from locally stored messages so DM partners always have their avatars
    try {
      if (typeof window !== 'undefined') {
        const rawMsgs = localStorage.getItem('anticeil_colony_messages_v3');
        if (rawMsgs) {
          const msgsMap = JSON.parse(rawMsgs);
          if (msgsMap && typeof msgsMap === 'object') {
            for (const list of Object.values(msgsMap) as any[]) {
              if (!Array.isArray(list)) continue;
              for (const msg of list) {
                if (msg && msg.senderId) {
                  const existing = map.get(msg.senderId);
                  if (!existing) {
                    map.set(msg.senderId, {
                      id: msg.senderId,
                      name: msg.senderName || 'Member',
                      email: '',
                      avatar: msg.senderAvatar || null,
                      username: msg.senderUsername || null,
                      role: 'member',
                      status: 'online',
                    });
                  } else if (!existing.avatar && msg.senderAvatar) {
                    existing.avatar = msg.senderAvatar;
                  }
                }
              }
            }
          }
        }
      }
    } catch {}

    return Array.from(map.values());
  }, [members, displayMembers, friendsList]);

  // Active DM partner resolution for user profile sidebar
  const isDmMode = Boolean(
    isHome ||
      activeChannel?.category === 'DIRECT MESSAGES' ||
      activeChannel?.isDirectMessage ||
      activeChannel?.id?.startsWith('dm-'),
  );

  const activeDmUserId = useMemo(() => {
    if (!activeChannel) return undefined;
    const myId = currentUser?.id ? String(currentUser.id) : '';
    if (activeChannel.dmUserId && String(activeChannel.dmUserId) !== myId) {
      return String(activeChannel.dmUserId);
    }
    if (activeChannel.id?.startsWith('dm-')) {
      const parts = activeChannel.id.slice(3).split('-').filter(Boolean);
      return parts.find((p) => String(p) !== myId && p !== 'chat');
    }
    return undefined;
  }, [activeChannel, currentUser?.id]);

  const activeDmMember = useMemo(() => {
    if (!activeDmUserId) return undefined;
    const myId = currentUser?.id ? String(currentUser.id) : '';
    return allKnownMembers.find(
      (m) => String(m.id) === String(activeDmUserId) && String(m.id) !== myId,
    );
  }, [activeDmUserId, allKnownMembers, currentUser?.id]);

  return {
    currentUserName,
    displayMembers,
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
    allKnownMembers,
    isDmMode,
    activeDmUserId,
    activeDmMember,
  };
}
