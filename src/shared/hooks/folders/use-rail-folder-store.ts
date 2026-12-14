import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { useChatPrefs } from '@/shared/hooks/chat-prefs-api';

const migrationQueues = new Map<string, Promise<void>>();
const legacyFolderKeys = ['anticeil_friend_folders', 'anticeil_colony_folders'];
const expandedChangedEvent = 'anticeil_rail_folder_expanded_changed';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readLegacyFolders(storageKey: string): RailFolder[] {
  try {
    const raw = localStorage.getItem(storageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isRecord)
      .map((folder) => ({
        id: String(folder.id ?? ''),
        name: typeof folder.name === 'string' ? folder.name : undefined,
        color: typeof folder.color === 'string' ? folder.color : undefined,
        itemIds: Array.isArray(folder.itemIds) ? folder.itemIds.map(String) : [],
        expanded: folder.expanded === true,
      }))
      .filter((folder) => folder.id !== '' && folder.itemIds.length > 0);
  } catch {
    return [];
  }
}

function expandedStorageKey(userId?: string): string {
  return `anticeil_rail_folder_expanded_${userId || 'guest'}`;
}

function readExpanded(userId?: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(expandedStorageKey(userId));
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    if (!isRecord(parsed)) return {};
    const result: Record<string, boolean> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (value === true) result[key] = true;
    }
    return result;
  } catch {
    return {};
  }
}

function writeExpanded(userId: string | undefined, value: Record<string, boolean>) {
  try {
    localStorage.setItem(expandedStorageKey(userId), JSON.stringify(value));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(expandedChangedEvent, { detail: value }));
  }
}

function uniqueIds(ids: string[]): string[] {
  return [...new Set(ids)];
}

function sameMembers(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

function mergeFolderItems({
  currentIds,
  nextIds,
  known,
  restricted,
}: {
  currentIds: string[];
  nextIds: string[];
  known: Set<string>;
  restricted: boolean;
}): string[] {
  if (!restricted) return uniqueIds(nextIds);
  const preserved = currentIds.filter((id) => !known.has(id));
  const nextKnown = nextIds.filter((id) => known.has(id));
  return uniqueIds([...preserved, ...nextKnown]);
}

function enqueueMigration(userId: string, task: () => Promise<void>): Promise<void> {
  const previous = migrationQueues.get(userId) || Promise.resolve();
  const next = previous.then(task, task);
  migrationQueues.set(
    userId,
    next.catch(() => undefined),
  );
  return next;
}

async function withMigrationLock(userId: string, task: () => Promise<void>): Promise<void> {
  const lockName = `anticeil_lists_migration_${userId}`;
  if (typeof navigator !== 'undefined' && navigator.locks) {
    await navigator.locks.request(lockName, task);
    return;
  }

  const lockKey = `anticeil_lists_migration_lock_${userId}`;
  const owner = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const readLock = (): { owner?: string; at?: number } | null => {
    try {
      const raw = localStorage.getItem(lockKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const existing = readLock();
  if (existing && typeof existing.at === 'number' && Date.now() - existing.at < 120000) {
    return;
  }

  try {
    localStorage.setItem(lockKey, JSON.stringify({ owner, at: Date.now() }));
    if (readLock()?.owner !== owner) return;
    await task();
  } finally {
    if (readLock()?.owner === owner) {
      try {
        localStorage.removeItem(lockKey);
      } catch {}
    }
  }
}

export function useRailFolderStore({
  userId,
  knownItemIds,
}: {
  userId?: string;
  knownItemIds?: string[];
}): RailFolderStore {
  const { prefs, createList, updateList, deleteList, isSynced } = useChatPrefs(userId);
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => readExpanded(userId));

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const actionsRef = useRef({ createList, updateList, deleteList });
  actionsRef.current = { createList, updateList, deleteList };
  const universeRef = useRef({ known: new Set<string>(), restricted: false });
  universeRef.current = {
    known: new Set(knownItemIds || []),
    restricted: knownItemIds !== undefined,
  };

  useEffect(() => {
    setExpanded(readExpanded(userId));
  }, [userId]);

  useEffect(() => {
    const handleExpandedChanged = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, boolean>>).detail;
      if (detail) setExpanded({ ...detail });
    };
    window.addEventListener(expandedChangedEvent, handleExpandedChanged);
    return () => window.removeEventListener(expandedChangedEvent, handleExpandedChanged);
  }, []);

  useEffect(() => {
    if (!userId || !isSynced) return;
    const markerKey = `anticeil_lists_migration_v1_${userId}`;
    if (localStorage.getItem(markerKey)) return;

    enqueueMigration(userId, () =>
      withMigrationLock(userId, async () => {
        if (localStorage.getItem(markerKey)) return;
        const planned = prefsRef.current.lists.map((list) => ({
          id: list.id,
          name: list.name,
          itemIds: [...list.itemIds],
        }));
        const nextExpanded = { ...readExpanded(userId) };

        for (const storageKey of legacyFolderKeys) {
          for (const folder of readLegacyFolders(storageKey)) {
            if (!folder.name || folder.itemIds.length === 0) continue;
            const existing = planned.find(
              (list) => list.name.trim().toLowerCase() === folder.name?.trim().toLowerCase(),
            );
            if (existing) {
              const missing = folder.itemIds.filter((itemId) => !existing.itemIds.includes(itemId));
              if (missing.length > 0) {
                await actionsRef.current.updateList(existing.id, {
                  itemIds: [...existing.itemIds, ...missing],
                });
                existing.itemIds.push(...missing);
              }
              if (folder.expanded) nextExpanded[existing.id] = true;
              continue;
            }
            const created = await actionsRef.current.createList(folder.name, folder.itemIds);
            if (created?.id) {
              planned.push({
                id: created.id,
                name: folder.name,
                itemIds: [...folder.itemIds],
              });
              if (folder.expanded) nextExpanded[created.id] = true;
            }
          }
        }

        writeExpanded(userId, nextExpanded);
        setExpanded(nextExpanded);
        localStorage.setItem(markerKey, 'done');
      }),
    ).catch(() => undefined);
  }, [userId, isSynced]);

  const folders = useMemo(
    () =>
      prefs.lists.map((list) => ({
        id: list.id,
        name: list.name,
        itemIds: list.itemIds,
        expanded: expanded[list.id],
      })),
    [prefs.lists, expanded],
  );

  const foldersRef = useRef(folders);
  foldersRef.current = folders;

  const updateFolders = useCallback<Dispatch<SetStateAction<RailFolder[]>>>(
    (value) => {
      const next = typeof value === 'function' ? value(foldersRef.current) : value;

      const nextExpanded = { ...readExpanded(userId) };
      for (const folder of next) {
        if (typeof folder.expanded === 'boolean') {
          nextExpanded[folder.id] = folder.expanded;
        }
      }
      writeExpanded(userId, nextExpanded);
      setExpanded(nextExpanded);

      const { known, restricted } = universeRef.current;
      const currentFolders = foldersRef.current;
      const currentById = new Map(currentFolders.map((folder) => [folder.id, folder]));
      const nextById = new Map(next.map((folder) => [folder.id, folder]));

      const syncItems = async (listId: string, nextIds: string[]) => {
        await actionsRef.current.updateList(listId, { itemIds: nextIds });
      };

      const run = async () => {
        for (const current of currentFolders) {
          const target = nextById.get(current.id);
          if (!target) {
            const preserved = restricted
              ? current.itemIds.filter((id) => !known.has(id))
              : [];
            if (preserved.length > 0) {
              await syncItems(current.id, preserved);
            } else {
              await actionsRef.current.deleteList(current.id);
            }
            continue;
          }

          const merged = mergeFolderItems({
            currentIds: current.itemIds,
            nextIds: target.itemIds,
            known,
            restricted,
          });

          if (target.name && target.name !== current.name) {
            await actionsRef.current.updateList(current.id, {
              name: target.name,
              ...(sameMembers(current.itemIds, merged) ? {} : { itemIds: merged }),
            });
            continue;
          }

          if (!sameMembers(current.itemIds, merged)) {
            await syncItems(current.id, merged);
          }
        }

        for (const target of next) {
          if (currentById.has(target.id)) continue;
          await actionsRef.current.createList(target.name || 'Folder', target.itemIds);
        }
      };

      run().catch(() => undefined);
    },
    [userId],
  );

  return { folders, updateFolders };
}

export interface RailFolder {
  id: string;
  name?: string;
  color?: string;
  itemIds: string[];
  expanded?: boolean;
}

export interface RailFolderStore {
  folders: RailFolder[];
  updateFolders: Dispatch<SetStateAction<RailFolder[]>>;
}
