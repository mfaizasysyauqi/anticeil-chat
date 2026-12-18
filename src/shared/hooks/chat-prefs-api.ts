import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '@/core/network/api';

export type MuteDuration = '8h' | '1w' | 'always';

export interface MutedEntry {
  label: MuteDuration;
  until: number | null;
}

export interface ChatList {
  id: string;
  name: string;
  itemIds: string[];
  createdAt?: string;
}

export interface ChatPrefs {
  archivedIds: string[];
  favouriteIds: string[];
  unreadIds: string[];
  pinnedColonyIds: string[];
  muted: Record<string, MutedEntry>;
  lists: ChatList[];
}

export type ChatPrefsAction =
  | 'archive'
  | 'unarchive'
  | 'favourite'
  | 'unfavourite'
  | 'mark_unread'
  | 'mark_read'
  | 'pin_colony'
  | 'unpin_colony'
  | 'mute'
  | 'unmute';

export const DEFAULT_CHAT_PREFS: ChatPrefs = {
  archivedIds: [],
  favouriteIds: [],
  unreadIds: [],
  pinnedColonyIds: [],
  muted: {},
  lists: [],
};

const EVENT_NAME = 'anticeil_chat_prefs_updated';

function getStorageKey(userId?: string): string | null {
  if (!userId || userId === 'default-user') return null;
  return `anticeil_chat_prefs_${userId}`;
}

export function normalizeChatPrefs(raw: any): ChatPrefs {
  const base = raw && typeof raw === 'object' ? raw : {};
  const muted: Record<string, MutedEntry> =
    base.muted && typeof base.muted === 'object' ? { ...base.muted } : {};
  const now = Date.now();
  for (const [k, v] of Object.entries(muted)) {
    if (v && typeof v.until === 'number' && v.until > 0 && v.until <= now) {
      delete muted[k];
    }
  }
  return {
    archivedIds: Array.isArray(base.archivedIds) ? base.archivedIds.map(String) : [],
    favouriteIds: Array.isArray(base.favouriteIds) ? base.favouriteIds.map(String) : [],
    unreadIds: Array.isArray(base.unreadIds) ? base.unreadIds.map(String) : [],
    pinnedColonyIds: Array.isArray(base.pinnedColonyIds) ? base.pinnedColonyIds.map(String) : [],
    muted,
    lists: Array.isArray(base.lists) ? base.lists : [],
  };
}

function readLocalPrefs(userId?: string): ChatPrefs {
  const key = getStorageKey(userId);
  if (!key) return DEFAULT_CHAT_PREFS;
  try {
    const raw = localStorage.getItem(key);
    if (raw) return normalizeChatPrefs(JSON.parse(raw));
  } catch {}
  return DEFAULT_CHAT_PREFS;
}

function writeLocalPrefs(userId: string | undefined, prefs: ChatPrefs) {
  const key = getStorageKey(userId);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(prefs));
  } catch {}
}

function broadcastPrefs(prefs: ChatPrefs) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: prefs }));
  }
}

export function isItemMuted(prefs: ChatPrefs, id: string): MutedEntry | null {
  const entry = prefs.muted[id];
  if (!entry) return null;
  if (typeof entry.until === 'number' && entry.until > 0 && entry.until <= Date.now()) {
    return null;
  }
  return entry;
}

export function formatMuteLabel(entry: MutedEntry | null, t: (s: string) => string): string {
  if (!entry) return '';
  if (entry.label === '8h') return t('Dibisukan 8 jam');
  if (entry.label === '1w') return t('Dibisukan 1 minggu');
  return t('Dibisukan selamanya');
}

export function clearChatPrefsUnread(userId: string | undefined, targetId: string): void {
  const key = getStorageKey(userId);
  const id = String(targetId || '');
  if (!key || !id) return;
  const prefs = readLocalPrefs(userId);
  if (!prefs.unreadIds.includes(id)) return;
  const next: ChatPrefs = {
    ...prefs,
    unreadIds: prefs.unreadIds.filter((item) => item !== id),
  };
  writeLocalPrefs(userId, next);
  broadcastPrefs(next);
  if (userId && userId !== 'default-user') {
    api
      .put('/v1/community/chat-prefs/action', { userId, targetId: id, action: 'mark_read' })
      .catch(() => undefined);
  }
}

export function useChatPrefs(userId?: string) {
  const [prefs, setPrefs] = useState<ChatPrefs>(() => readLocalPrefs(userId));
  const [isSynced, setIsSynced] = useState(false);
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  useEffect(() => {
    if (!userId || userId === 'default-user') {
      setPrefs(DEFAULT_CHAT_PREFS);
      setIsSynced(true);
      return;
    }
    setPrefs(readLocalPrefs(userId));
    setIsSynced(false);
    let mounted = true;
    api
      .get<ChatPrefs>(`/v1/community/chat-prefs?userId=${encodeURIComponent(userId)}`)
      .then((remote) => {
        if (!mounted || !remote) return;
        const normalized = normalizeChatPrefs(remote);
        setPrefs(normalized);
        writeLocalPrefs(userId, normalized);
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setIsSynced(true);
      });

    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<ChatPrefs>).detail;
      if (detail) setPrefs(normalizeChatPrefs(detail));
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== getStorageKey(userId) || !e.newValue) return;
      try {
        setPrefs(normalizeChatPrefs(JSON.parse(e.newValue)));
      } catch {}
    };
    window.addEventListener(EVENT_NAME, onSync);
    window.addEventListener('storage', onStorage);
    return () => {
      mounted = false;
      window.removeEventListener(EVENT_NAME, onSync);
      window.removeEventListener('storage', onStorage);
    };
  }, [userId]);

  const applyAndSync = useCallback(
    (next: ChatPrefs) => {
      const normalized = normalizeChatPrefs(next);
      prefsRef.current = normalized;
      setPrefs(normalized);
      writeLocalPrefs(userId, normalized);
      broadcastPrefs(normalized);
    },
    [userId],
  );

  const performAction = useCallback(
    async (targetId: string, action: ChatPrefsAction, duration?: MuteDuration) => {
      const tid = String(targetId);
      const toggleIn = (arr: string[], add: boolean) =>
        add ? (arr.includes(tid) ? arr : [tid, ...arr]) : arr.filter((x) => x !== tid);

      const optimistic: ChatPrefs = {
        ...prefsRef.current,
        muted: { ...prefsRef.current.muted },
      };

      switch (action) {
        case 'archive': optimistic.archivedIds = toggleIn(optimistic.archivedIds, true); break;
        case 'unarchive': optimistic.archivedIds = toggleIn(optimistic.archivedIds, false); break;
        case 'favourite': optimistic.favouriteIds = toggleIn(optimistic.favouriteIds, true); break;
        case 'unfavourite': optimistic.favouriteIds = toggleIn(optimistic.favouriteIds, false); break;
        case 'mark_unread': optimistic.unreadIds = toggleIn(optimistic.unreadIds, true); break;
        case 'mark_read': optimistic.unreadIds = toggleIn(optimistic.unreadIds, false); break;
        case 'pin_colony': optimistic.pinnedColonyIds = toggleIn(optimistic.pinnedColonyIds, true); break;
        case 'unpin_colony': optimistic.pinnedColonyIds = toggleIn(optimistic.pinnedColonyIds, false); break;
        case 'mute': {
          const dur: MuteDuration = duration === '8h' || duration === '1w' ? duration : 'always';
          const ms = dur === '8h' ? 8 * 3600 * 1000 : dur === '1w' ? 7 * 24 * 3600 * 1000 : null;
          optimistic.muted[tid] = { label: dur, until: ms ? Date.now() + ms : null };
          break;
        }
        case 'unmute': {
          delete optimistic.muted[tid];
          break;
        }
      }

      applyAndSync(optimistic);

      if (userId && userId !== 'default-user') {
        try {
          const res = await api.put<{ success: boolean; prefs?: ChatPrefs }>(
            '/v1/community/chat-prefs/action',
            { userId, targetId: tid, action, duration },
          );
          if (res?.prefs) applyAndSync(res.prefs);
        } catch {}
      }
    },
    [userId, applyAndSync],
  );

  const createList = useCallback(
    async (name: string, itemIds: string[]): Promise<ChatList | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const tempList: ChatList = {
        id: `list_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        itemIds: Array.from(new Set(itemIds.map(String))),
        createdAt: new Date().toISOString(),
      };
      applyAndSync({ ...prefsRef.current, lists: [...prefsRef.current.lists, tempList] });

      if (userId && userId !== 'default-user') {
        try {
          const res = await api.post<{ success: boolean; list?: ChatList; prefs?: ChatPrefs }>(
            '/v1/community/chat-lists',
            { userId, name: trimmed, itemIds: tempList.itemIds },
          );
          if (res?.prefs) applyAndSync(res.prefs);
          return res?.list || tempList;
        } catch {}
      }
      return tempList;
    },
    [userId, applyAndSync],
  );

  const toggleListItem = useCallback(
    async (listId: string, itemId: string) => {
      const tid = String(itemId);
      const nextLists = prefsRef.current.lists.map((l) => {
        if (l.id !== listId) return l;
        const exists = l.itemIds.includes(tid);
        return {
          ...l,
          itemIds: exists ? l.itemIds.filter((x) => x !== tid) : [...l.itemIds, tid],
        };
      });
      applyAndSync({ ...prefsRef.current, lists: nextLists });

      if (userId && userId !== 'default-user') {
        try {
          const res = await api.put<{ success: boolean; prefs?: ChatPrefs }>(
            `/v1/community/chat-lists/${encodeURIComponent(listId)}`,
            { userId, toggleItemId: tid },
          );
          if (res?.prefs) applyAndSync(res.prefs);
        } catch {}
      }
    },
    [userId, applyAndSync],
  );

  const updateList = useCallback(
    async (listId: string, updates: { name?: string; itemIds?: string[] }) => {
      const trimmedName = updates.name?.trim();
      const nextItemIds = updates.itemIds
        ? Array.from(new Set(updates.itemIds.map(String)))
        : undefined;
      const nextLists = prefsRef.current.lists.map((list) => {
        if (list.id !== listId) return list;
        return {
          ...list,
          name: trimmedName ? trimmedName : list.name,
          itemIds: nextItemIds ? nextItemIds : list.itemIds,
        };
      });
      applyAndSync({ ...prefsRef.current, lists: nextLists });

      if (userId && userId !== 'default-user') {
        try {
          const res = await api.put<{ success: boolean; prefs?: ChatPrefs }>(
            `/v1/community/chat-lists/${encodeURIComponent(listId)}`,
            {
              userId,
              ...(trimmedName ? { name: trimmedName } : {}),
              ...(nextItemIds ? { itemIds: nextItemIds } : {}),
            },
          );
          if (res?.prefs) applyAndSync(res.prefs);
        } catch {}
      }
    },
    [userId, applyAndSync],
  );

  const deleteList = useCallback(
    async (listId: string) => {
      applyAndSync({
        ...prefsRef.current,
        lists: prefsRef.current.lists.filter((l) => l.id !== listId),
      });
      if (userId && userId !== 'default-user') {
        try {
          const res = await api.delete<{ success: boolean; prefs?: ChatPrefs }>(
            `/v1/community/chat-lists/${encodeURIComponent(listId)}?userId=${encodeURIComponent(userId)}`,
          );
          if (res?.prefs) applyAndSync(res.prefs);
        } catch {}
      }
    },
    [userId, applyAndSync],
  );

  return {
    prefs,
    performAction,
    createList,
    toggleListItem,
    updateList,
    deleteList,
    isSynced,
  };
}
