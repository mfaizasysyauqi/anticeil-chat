import { type ColonyChannel, resolveChannelType } from '@/core/types';
import {
  saveStoredChannels,
  saveStoredMessages,
  saveStoredDmChannels,
  saveStoredColonies,
  clearFriendCache,
} from '@/features/chat/data/chat-defaults';
import type { ColonySocketContext } from '@/features/chat/presentation/hooks/colony-socket/colony-socket-context';

export function createChannelHandlers(ctx: ColonySocketContext) {
  const {
    setMessagesMap,
    setChannels,
    setActiveChannelId,
    setColonies,
    activeColonyId,
    setActiveColonyId,
    currentUser,
  } = ctx;

  const handleChannelCreated = (rawCh: ColonyChannel) => {
    if (!rawCh?.id) return;
    const newCh: ColonyChannel = {
      ...rawCh,
      type: resolveChannelType(rawCh),
    };
    setChannels((prev) => {
      if (prev.some((c) => c.id === newCh.id)) {
        return prev.map((c) => (c.id === newCh.id ? { ...c, ...newCh } : c));
      }
      const updated = [...prev, newCh];
      try {
        saveStoredChannels(updated);
      } catch {}
      return updated;
    });
  };

  const handleChannelUpdated = (rawCh: ColonyChannel) => {
    if (!rawCh?.id) return;
    const updatedCh: ColonyChannel = {
      ...rawCh,
      type: resolveChannelType(rawCh),
    };
    setChannels((prev) => {
      const updated = prev.map((c) => (c.id === updatedCh.id ? { ...c, ...updatedCh } : c));
      try {
        saveStoredChannels(updated);
      } catch {}
      return updated;
    });
  };

  const handleChannelDeleted = ({ id }: { id: string }) => {
    setChannels((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      try {
        saveStoredChannels(updated);
      } catch {}
      return updated;
    });
    setActiveChannelId((current) => (current === id ? '' : current));
  };

  const handleColonyDeleted = ({ colonyId }: { colonyId: string }) => {
    if (!colonyId) return;
    if (setColonies) {
      setColonies((prev) => {
        const next = prev.filter((c) => c.id !== colonyId);
        saveStoredColonies(next);
        return next;
      });
    }
    setChannels((prev) => {
      const next = prev.filter((c) => c.colonyId !== colonyId);
      try {
        saveStoredChannels(next);
      } catch {}
      return next;
    });
    if (activeColonyId === colonyId && setActiveColonyId) {
      setActiveColonyId('anticeil');
      setActiveChannelId('');
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
      window.dispatchEvent(new Event('anticeil_channels_changed'));
    }
  };

  const handleDiscoverColonyUpdated = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
  };

  const handleFriendRemoved = ({
    userId,
    friendId,
    userIds,
    friendIds,
  }: {
    userId?: string;
    friendId?: string;
    userIds?: string[];
    friendIds?: string[];
  }) => {
    const myId = currentUser?.id ? String(currentUser.id) : '';
    if (!myId || (!userId && !friendId)) return;
    const uList = Array.isArray(userIds) && userIds.length > 0 ? userIds.map(String) : userId ? [String(userId)] : [];
    const fList = Array.isArray(friendIds) && friendIds.length > 0 ? friendIds.map(String) : friendId ? [String(friendId)] : [];
    const isUserSide = uList.includes(myId);
    const isFriendSide = fList.includes(myId);
    if (!isUserSide && !isFriendSide) return;
    const peerIds = isUserSide ? fList : uList;
    const peerId = peerIds[0] || '';
    if (!peerId) return;

    peerIds.forEach((pid) => clearFriendCache(pid, myId));

    setChannels((prev) => {
      const next = prev.filter(
        (c) =>
          !(
            c.category === 'DIRECT MESSAGES' &&
            peerIds.some((pid) => c.dmUserId === pid || c.id === `dm-${pid}` || c.id.includes(pid))
          ),
      );
      if (next.length !== prev.length) {
        try {
          saveStoredDmChannels(next.filter((c) => c.category === 'DIRECT MESSAGES'));
        } catch {}
      }
      return next;
    });

    setMessagesMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of Object.keys(next)) {
        if (peerIds.some((pid) => key === `dm-${pid}` || key.includes(pid))) {
          delete next[key];
          changed = true;
        }
      }
      if (changed) {
        try {
          saveStoredMessages(next);
        } catch {}
        return next;
      }
      return prev;
    });

    setActiveChannelId((curr) =>
      curr && peerIds.some((pid) => curr === `dm-${pid}` || curr.includes(pid)) ? '' : curr,
    );

    if (typeof window !== 'undefined') {
      peerIds.forEach((pid) => {
        window.dispatchEvent(new CustomEvent('anticeil_friend_removed', { detail: { friendId: pid } }));
      });
    }
  };

  const clearDmKeysFromMessages = (keys: string[]) => {
    if (!keys.length) return;
    setMessagesMap((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const key of keys) {
        if (key in next) {
          delete next[key];
          changed = true;
        }
      }
      if (changed) {
        try {
          saveStoredMessages(next);
        } catch {}
        return next;
      }
      return prev;
    });
  };

  const removeDmChannels = (keys: string[]) => {
    if (!keys.length) return;
    setChannels((prev) => {
      const next = prev.filter((c) => !keys.includes(c.id));
      try {
        saveStoredDmChannels(next.filter((c) => c.category === 'DIRECT MESSAGES'));
      } catch {}
      return next;
    });
    setActiveChannelId((curr) => (keys.includes(curr) ? '' : curr));
  };

  const handleDmHistoryCleared = ({
    channelId,
    candidateIds,
    clearedBy,
    forEveryone,
  }: {
    channelId?: string;
    candidateIds?: string[];
    clearedBy?: string;
    forEveryone?: boolean;
  }) => {
    if (!forEveryone && clearedBy && currentUser?.id && String(clearedBy) !== String(currentUser.id)) {
      return;
    }
    const keys = Array.isArray(candidateIds) && candidateIds.length > 0 ? candidateIds : channelId ? [channelId] : [];
    clearDmKeysFromMessages(keys);
    if (forEveryone) removeDmChannels(keys);
  };

  const handleLocalDmHistoryCleared = (e: any) => {
    const keys = Array.isArray(e?.detail?.candidateIds) ? e.detail.candidateIds : e?.detail?.channelId ? [e.detail.channelId] : [];
    clearDmKeysFromMessages(keys);
    if (e?.detail?.forEveryone) removeDmChannels(keys);
  };

  const handleServerBoosted = (payload: {
    id?: string;
    boostsCount?: number;
    boostTier?: number;
  }) => {
    if (!payload?.id || !setColonies) return;
    setColonies((prev) => {
      const idx = prev.findIndex((c) => c.id === payload.id);
      if (idx < 0) return prev;
      const next = prev.map((c) =>
        c.id === payload.id
          ? {
              ...c,
              boostsCount:
                typeof payload.boostsCount === 'number'
                  ? payload.boostsCount
                  : c.boostsCount,
              boostTier:
                typeof payload.boostTier === 'number'
                  ? payload.boostTier
                  : c.boostTier,
            }
          : c,
      );
      try {
        saveStoredColonies(next);
      } catch {}
      return next;
    });
  };

  const handleHubUpdated = (payload: any) => {
    if (!payload?.id) return;
    setColonies?.((prev) => {
      const exists = prev.some((c) => c.id === payload.id);
      const next = exists
        ? prev.map((c) => (c.id === payload.id ? { ...c, ...payload } : c))
        : prev;
      try {
        saveStoredColonies(next);
      } catch {}
      return next;
    });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('anticeil_colony_hub_updated', { detail: payload }));
    }
  };

  const handleChannelPermissionsUpdated = (payload: {
    channelId?: string;
    overwrite?: any;
    deletedTargetId?: string;
  }) => {
    const { channelId, overwrite, deletedTargetId } = payload || {};
    if (!channelId || (!overwrite?.id && !deletedTargetId)) return;
    setChannels((prev) => {
      let changed = false;
      const next = prev.map((c) => {
        if (c.id !== channelId) return c;
        const current = Array.isArray(c.permissionOverwrites) ? c.permissionOverwrites : [];
        const updated = overwrite?.id
          ? [...current.filter((o) => o.id !== overwrite.id), overwrite]
          : current.filter((o) => o.id !== deletedTargetId);
        changed = true;
        return { ...c, permissionOverwrites: updated };
      });
      if (!changed) return prev;
      try {
        saveStoredChannels(next);
      } catch {}
      return next;
    });
  };

  const handleHubCreated = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
  };

  const handleHubDeleted = (payload: { id?: string }) => {
    if (payload?.id) handleColonyDeleted({ colonyId: payload.id });
  };

  return {
    handleChannelCreated,
    handleChannelUpdated,
    handleChannelDeleted,
    handleColonyDeleted,
    handleDiscoverColonyUpdated,
    handleFriendRemoved,
    handleDmHistoryCleared,
    handleLocalDmHistoryCleared,
    handleServerBoosted,
    handleHubUpdated,
    handleChannelPermissionsUpdated,
    handleHubCreated,
    handleHubDeleted,
  };
}
