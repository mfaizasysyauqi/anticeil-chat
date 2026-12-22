import { getAuthToken, hasSessionHint } from '@/core/network/auth-token';
import type { Colony } from './colony-model-types';

export const DEFAULT_COLONIES: Colony[] = [
  {
    id: 'anticeil',
    name: 'Pesan Langsung',
    iconType: 'logo',
    initials: 'DM',
    description: 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.',
  },
];

const STORAGE_KEY_COLONIES = 'anticeil_colony_colonies_v3';

export function getStorageKeyColonies(): string {
  try {
    const rawUser =
      typeof window !== 'undefined'
        ? localStorage.getItem('anticeil_current_user') ||
          localStorage.getItem('user') ||
          localStorage.getItem('currentUser')
        : null;
    const user = rawUser ? JSON.parse(rawUser) : null;
    let userId = user?.id;
    if (!userId && typeof window !== 'undefined') {
      const auth = getAuthToken();
      if (auth) {
        const tokenStr = auth.startsWith('Bearer ') ? auth.slice(7) : auth;
        const parts = tokenStr.split('.');
        if (parts.length === 3) {
          try {
            const p = JSON.parse(atob(parts[1]));
            userId = p?.id || p?.sub;
          } catch {}
        }
      }
    }
    if (userId) {
      return `anticeil_colony_colonies_v3_${userId}`;
    }
  } catch {}
  return STORAGE_KEY_COLONIES;
}

export function cleanLegacyStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    if (localStorage.getItem('anticeil_current_colony') === 'colony_cyberpunk') {
      localStorage.setItem('anticeil_current_colony', 'anticeil');
    }
    const token = getAuthToken();
    if (!token && !hasSessionHint()) {
      localStorage.removeItem('anticeil_colony_dm_channels_v3');
      localStorage.removeItem('anticeil_colony_channels_v3');
      localStorage.removeItem(STORAGE_KEY_COLONIES);
    }
    const keysToRemove: string[] = [STORAGE_KEY_COLONIES];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('anticeil_community_') ||
          key.startsWith('anticeil_hub_') ||
          key === 'anticeil_hubs')
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}

export const DUMMY_COLONY_IDS = new Set([
  'hub_agl',
  'hub_tech',
  'hub_lofi',
  'hub_edu',
  'hub_hangout',
  'colony_cyberpunk',
  'colony_atlas',
  'colony_gamedev',
  'colony_design',
  'colony_lofi',
  'colony_anime',
]);

export function loadStoredColonies(): Colony[] {
  try {
    cleanLegacyStorage();
    const token = typeof window !== 'undefined' ? (getAuthToken()) : null;
    if (!token && !hasSessionHint()) return DEFAULT_COLONIES;
    const userKey = getStorageKeyColonies();
    if (userKey === STORAGE_KEY_COLONIES) return DEFAULT_COLONIES;
    const raw = localStorage.getItem(userKey);
    if (!raw) return DEFAULT_COLONIES;
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) && parsed.length > 0
      ? parsed.filter((c) => !DUMMY_COLONY_IDS.has(c.id))
      : DEFAULT_COLONIES;
    return list.map((c) => {
      const sanitized = c.id === 'anticeil' ? { ...c, iconType: 'logo', iconUrl: undefined } : c;
      return {
        ...sanitized,
        membersCount: typeof sanitized.membersCount === 'number' && sanitized.membersCount > 0 ? sanitized.membersCount : 1,
        onlineCount: typeof sanitized.onlineCount === 'number' && sanitized.onlineCount > 0 ? sanitized.onlineCount : 1,
      };
    });
  } catch {
    return DEFAULT_COLONIES;
  }
}

export function saveStoredColonies(colonies: Colony[]): void {
  try {
    const userKey = getStorageKeyColonies();
    const next = JSON.stringify(colonies);
    const previous = userKey ? localStorage.getItem(userKey) : null;

    if (userKey && userKey !== STORAGE_KEY_COLONIES) {
      localStorage.setItem(userKey, next);
    }

    if (previous === next) return;

    window.dispatchEvent(new Event('anticeil_colonies_changed'));
    window.dispatchEvent(new Event('anticeil_hubs_changed'));
  } catch (err) {
    console.error('Failed to save community hubs to storage', err);
  }
}
