import type {
  FolderPlan,
  FolderPlanItem,
  OrganizeFolderInput,
} from '@/shared/contracts/atlas-agent/index';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function friendSource(friends: unknown): unknown[] {
  if (Array.isArray(friends)) return friends;
  if (isRecord(friends) && Array.isArray(friends.allFriends)) return friends.allFriends;
  return [];
}

function buildFolderCandidates({
  friends,
  colonies,
  dmChannels,
}: {
  friends?: unknown;
  colonies?: Array<{ id?: string; name?: string }>;
  dmChannels?: Array<{
    id?: string;
    name?: string;
    isGroupDm?: boolean;
    dmUserIds?: string[];
  }>;
}): FolderPlanItem[] {
  const candidates: FolderPlanItem[] = [];
  const seen = new Set<string>();

  const push = (candidate: FolderPlanItem) => {
    if (!candidate.id || seen.has(candidate.id)) return;
    seen.add(candidate.id);
    candidates.push(candidate);
  };

  for (const friend of friendSource(friends)) {
    if (!isRecord(friend)) continue;
    const id = String(friend.id ?? '');
    push({
      id,
      name: String(friend.name ?? friend.username ?? id),
      kind: 'friend',
    });
  }

  for (const colony of colonies || []) {
    const id = String(colony.id ?? '');
    push({ id, name: String(colony.name ?? id), kind: 'colony' });
  }

  for (const dm of dmChannels || []) {
    const id = String(dm.id ?? '');
    if (!id || !(dm.isGroupDm || id.startsWith('gdm-'))) continue;
    push({ id, name: String(dm.name || 'Group DM'), kind: 'groupDm' });
  }

  return candidates;
}

function resolveFolderPlan({
  folders,
  candidates,
  lists,
}: {
  folders: OrganizeFolderInput[];
  candidates: FolderPlanItem[];
  lists: FolderListSnapshot[];
}): FolderPlan {
  const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
  const byName = new Map<string, FolderPlanItem>();
  for (const candidate of candidates) {
    const key = candidate.name.trim().toLowerCase();
    if (key && !byName.has(key)) byName.set(key, candidate);
  }

  const unresolved = new Set<string>();
  const merged = new Map<string, { name: string; items: FolderPlanItem[] }>();

  for (const folder of folders) {
    const name = folder.name.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const bucket = merged.get(key) || { name, items: [] };
    for (const raw of folder.items) {
      const value = raw.trim();
      if (!value) continue;
      const candidate = byId.get(value) || byName.get(value.toLowerCase());
      if (!candidate) {
        unresolved.add(value);
        continue;
      }
      if (!bucket.items.some((item) => item.id === candidate.id)) {
        bucket.items.push(candidate);
      }
    }
    merged.set(key, bucket);
  }

  const planned = [];
  for (const bucket of merged.values()) {
    if (bucket.items.length === 0) continue;
    const list = lists.find(
      (candidate) => candidate.name.trim().toLowerCase() === bucket.name.toLowerCase(),
    );
    const addItemIds = bucket.items
      .filter((item) => !list?.itemIds.includes(item.id))
      .map((item) => item.id);
    planned.push({
      name: bucket.name,
      isNew: !list,
      listId: list?.id,
      items: bucket.items,
      addItemIds,
      alreadyItemIds: bucket.items
        .filter((item) => list?.itemIds.includes(item.id))
        .map((item) => item.id),
      nextItemIds: [...new Set([...(list?.itemIds || []), ...addItemIds])],
      previousItemIds: list ? [...list.itemIds] : undefined,
    });
  }

  return { folders: planned, unresolved: [...unresolved] };
}

export const folderPlanUtils = {
  buildFolderCandidates,
  resolveFolderPlan,
};

export interface FolderListSnapshot {
  id: string;
  name: string;
  itemIds: string[];
}
