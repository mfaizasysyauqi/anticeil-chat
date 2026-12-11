import { useMemo } from 'react';
import type { ColonyMember, ColonyRole } from '@/features/chat/domain/entities/chat-types';
import type { UseChatMembersProps } from '@/features/chat/presentation/hooks/chat-members-types';

export function useChatMembersDirectory({
  members,
  currentUser,
  activeColony,
  activeChannel,
  isHome,
  friendsList,
}: UseChatMembersProps) {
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
    displayMembers,
    allKnownMembers,
    isDmMode,
    activeDmUserId,
    activeDmMember,
  };
}
