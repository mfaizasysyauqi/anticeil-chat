import { api } from '@/core/network/api';

export interface RegisteredGame {
  id: string;
  name: string;
  verified: boolean;
  lastPlayed: string;
  enabled: boolean;
  icon?: string;
}

export interface UserConnectionItem {
  id: string;
  platformId: string;
  accountName: string;
  platformName: string;
  icon: string;
  displayOnProfile: boolean;
  displayStatus: boolean;
  displayName?: string;
  profileUrl?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  publicRepos?: number;
  verified?: boolean;
  connectedAt?: string;
}

export interface LiveActivityPresence {
  appId?: string | null;
  title: string;
  subtitle: string;
  icon?: string;
  type?: string;
  startedAt?: string;
  profileUrl?: string | null;
}

export interface AuthorizedAppDetail {
  id: string;
  name: string;
  authorizedDate: string;
  icon: string;
  permissionsCount: number;
  permissionsList: string[];
  aboutInfo: string;
  policiesUrl: string;
}

const GAMES_STORAGE_KEY = 'anticeil_registered_games';

function emitActivityChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('anticeil_activity_changed'));
  }
}

export const gamesAppsApi = {
  // Games
  getRegisteredGames: async (): Promise<RegisteredGame[]> => {
    try {
      const data = await api.request<RegisteredGame[]>('GET', '/v1/community/games');
      if (Array.isArray(data)) {
        localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    } catch {}
    return [];
  },

  addGame: async (name: string, icon = '🎮', verified = false): Promise<RegisteredGame> => {
    const created = await api.request<RegisteredGame>('POST', '/v1/community/games', {
      id: `game_${Date.now()}`,
      name,
      verified,
      lastPlayed: 'Baru saja',
      enabled: true,
      icon,
    });
    const current = await gamesAppsApi.getRegisteredGames().catch(() => []);
    localStorage.setItem(
      GAMES_STORAGE_KEY,
      JSON.stringify([created, ...current.filter((g) => g.id !== created.id)]),
    );
    return created;
  },

  toggleGameOverlay: async (id: string, enabled: boolean): Promise<void> => {
    await api.request('PUT', `/v1/community/games/${encodeURIComponent(id)}`, { enabled });
  },

  removeGame: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/community/games/${encodeURIComponent(id)}`);
  },

  // Connectors (Fullstack DB CRUD + Real Verification)
  getUserConnections: async (): Promise<UserConnectionItem[]> => {
    try {
      const data = await api.request<UserConnectionItem[]>('GET', '/v1/community/connectors');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  addConnection: async (conn: Omit<UserConnectionItem, 'id'>): Promise<UserConnectionItem> => {
    return api.request<UserConnectionItem>('POST', '/v1/community/connectors', conn);
  },

  toggleConnectionField: async (
    id: string,
    field: 'displayOnProfile' | 'displayStatus',
    value: boolean,
  ): Promise<void> => {
    await api.request('PUT', `/v1/community/connectors/${encodeURIComponent(id)}`, { [field]: value });
  },

  removeConnection: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/community/connectors/${encodeURIComponent(id)}`);
  },

  connectAppToken: async (
    platformId: string,
    payload: { token: string; accountName?: string; baseUrl?: string },
  ): Promise<void> => {
    await api.request('POST', '/v1/community/connectors', { platformId, ...payload });
  },

  // Live Activity Presence (Fullstack DB)
  getActiveActivity: async (userId?: string): Promise<LiveActivityPresence | null> => {
    try {
      const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
      return await api.request<LiveActivityPresence | null>(
        'GET',
        `/v1/community/activity${query}`,
      );
    } catch {
      return null;
    }
  },

  setActiveActivity: async (activity: Omit<LiveActivityPresence, 'startedAt'> | null): Promise<void> => {
    try {
      await api.request('PUT', '/v1/community/activity', activity || {});
    } catch {}
    emitActivityChanged();
  },

  clearActiveActivity: async (): Promise<void> => {
    try {
      await api.request('PUT', '/v1/community/activity', {});
    } catch {}
    emitActivityChanged();
  },

  touchActiveActivity: async (): Promise<void> => {
    try {
      await api.request('PUT', '/v1/community/activity/heartbeat', {});
    } catch {}
  },

  // Authorized OAuth Apps (Per-User Scoped, separate from App Directory catalog)
  getAuthorizedApps: async (): Promise<AuthorizedAppDetail[]> => {
    try {
      const data = await api.request<AuthorizedAppDetail[]>('GET', '/v1/users/me/authorized-apps');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  deauthorizeApp: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/users/me/authorized-apps/${encodeURIComponent(id)}`);
  },
};
