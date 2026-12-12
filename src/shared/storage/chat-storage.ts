import type { ColonyChannel, ColonyMessage } from '@/core/types';

const STORAGE_KEY_MESSAGES = 'anticeil_colony_messages_v3';
const STORAGE_KEY_CHANNELS = 'anticeil_colony_channels_v3';

export function loadStoredMessages(): Record<string, ColonyMessage[]> {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_MESSAGES) : null;
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveStoredMessages(messages: Record<string, ColonyMessage[]>): void {
  try {
    localStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages));
  } catch (err) {
    console.error('Failed to save community messages to storage', err);
  }
}

export const loadStoredChatMessages = loadStoredMessages;
export const saveStoredChatMessages = saveStoredMessages;

export function loadStoredChannels(): ColonyChannel[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_CHANNELS) : null;
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed
      .filter((c) => {
        if (!c || !c.id || seen.has(c.id) || c.id.startsWith('ch_cp_')) return false;
        seen.add(c.id);
        return true;
      })
      .map((c) => ((c.type === 'text' || !c.type) && c.name === 'General' ? { ...c, name: 'general' } : c));
  } catch {
    return [];
  }
}

export function saveStoredChannels(channels: ColonyChannel[]): void {
  try {
    const seen = new Set<string>();
    const unique = channels.filter((c) => {
      if (!c || !c.id || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
    localStorage.setItem(STORAGE_KEY_CHANNELS, JSON.stringify(unique));
  } catch (err) {
    console.error('Failed to save community channels', err);
  }
}
