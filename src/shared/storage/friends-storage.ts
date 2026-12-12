import {
  loadStoredDmChannels,
  loadStoredMessages,
  saveStoredDmChannels,
  saveStoredMessages,
  setClosedDmId,
} from '@/shared/storage/chat-storage';

export function clearFriendCache(friendId: string, currentUserId?: string): void {
  try {
    if (typeof window === 'undefined' || !friendId) return;
    const targetDmIds = new Set<string>([`dm-${friendId}`]);
    if (currentUserId) {
      const sorted = [String(currentUserId), String(friendId)].sort();
      targetDmIds.add(`dm-${sorted[0]}-${sorted[1]}`);
      targetDmIds.add(`dm-${currentUserId}-${friendId}`);
      targetDmIds.add(`dm-${friendId}-${currentUserId}`);
    }

    const storedDms = loadStoredDmChannels();
    const removedIds: string[] = [];
    const remainingDms = storedDms.filter((c) => {
      if (c.isGroupDm || c.id.startsWith('gdm-')) return true;
      const match =
        c.dmUserId === friendId ||
        targetDmIds.has(c.id) ||
        c.id.includes(friendId);
      if (match) removedIds.push(c.id);
      return !match;
    });
    if (removedIds.length > 0) {
      saveStoredDmChannels(remainingDms);
      removedIds.forEach((id) => setClosedDmId(id, true));
    }
    targetDmIds.forEach((id) => setClosedDmId(id, true));

    const storedMessages = loadStoredMessages();
    let msgChanged = false;
    for (const id of [...targetDmIds, ...removedIds]) {
      if (id in storedMessages) {
        delete storedMessages[id];
        msgChanged = true;
      }
    }
    if (msgChanged) {
      saveStoredMessages(storedMessages);
    }
  } catch {}
}
