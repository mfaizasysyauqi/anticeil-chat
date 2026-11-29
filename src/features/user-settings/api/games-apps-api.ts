import { api } from '@/lib/api';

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
const CONNS_STORAGE_KEY = 'anticeil_user_connections';
const APPS_STORAGE_KEY = 'anticeil_authorized_apps';

const DEFAULT_GAMES: RegisteredGame[] = [];
const DEFAULT_CONNECTIONS: UserConnectionItem[] = [];
const DEFAULT_APPS: AuthorizedAppDetail[] = [];

export const gamesAppsApi = {
  // Games
  getRegisteredGames: async (): Promise<RegisteredGame[]> => {
    try {
      const data = await api.get<RegisteredGame[]>('/v1/community/games');
      if (Array.isArray(data) && data.length > 0) {
        localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    } catch {}

    try {
      const stored = localStorage.getItem(GAMES_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}

    return DEFAULT_GAMES;
  },

  addGame: async (name: string, icon = '🎮', verified = false): Promise<RegisteredGame> => {
    const newGame: RegisteredGame = {
      id: `game_${Date.now()}`,
      name,
      verified,
      lastPlayed: 'Baru saja',
      enabled: true,
      icon,
    };

    try {
      await api.post('/v1/community/games', newGame);
    } catch {}

    const current = await gamesAppsApi.getRegisteredGames();
    const updated = [newGame, ...current];
    localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated));
    return newGame;
  },

  toggleGameOverlay: async (id: string, enabled: boolean): Promise<void> => {
    try {
      await api.put(`/v1/community/games/${id}`, { enabled });
    } catch {}

    const current = await gamesAppsApi.getRegisteredGames();
    const updated = current.map((g) => (g.id === id ? { ...g, enabled } : g));
    localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated));
  },

  removeGame: async (id: string): Promise<void> => {
    try {
      await api.delete(`/v1/community/games/${id}`);
    } catch {}

    const current = await gamesAppsApi.getRegisteredGames();
    const updated = current.filter((g) => g.id !== id);
    localStorage.setItem(GAMES_STORAGE_KEY, JSON.stringify(updated));
  },

  // Connections (Fullstack DB CRUD + Real Verification)
  getUserConnections: async (): Promise<UserConnectionItem[]> => {
    try {
      const data = await api.get<UserConnectionItem[]>('/v1/community/connections');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  addConnection: async (conn: Omit<UserConnectionItem, 'id'>): Promise<UserConnectionItem> => {
    return api.post<UserConnectionItem>('/v1/community/connections', conn);
  },

  toggleConnectionField: async (
    id: string,
    field: 'displayOnProfile' | 'displayStatus',
    value: boolean
  ): Promise<void> => {
    await api.put(`/v1/community/connections/${id}`, { [field]: value });
  },

  removeConnection: async (id: string): Promise<void> => {
    await api.delete(`/v1/community/connections/${id}`);
  },

  // Live Activity Presence (Fullstack DB)
  getActiveActivity: async (): Promise<LiveActivityPresence | null> => {
    try {
      return await api.get<LiveActivityPresence | null>('/v1/community/activity');
    } catch {
      return null;
    }
  },

  setActiveActivity: async (activity: Omit<LiveActivityPresence, 'startedAt'> | null): Promise<void> => {
    try {
      await api.put('/v1/community/activity', activity || {});
    } catch {}
  },

  // Authorized Apps
  getAuthorizedApps: async (): Promise<AuthorizedAppDetail[]> => {
    try {
      const data = await api.get<AuthorizedAppDetail[]>('/v1/community/apps');
      if (Array.isArray(data) && data.length > 0) {
        localStorage.setItem(APPS_STORAGE_KEY, JSON.stringify(data));
        return data;
      }
    } catch {}

    try {
      const stored = localStorage.getItem(APPS_STORAGE_KEY);
      if (stored) return JSON.parse(stored);
    } catch {}

    return DEFAULT_APPS;
  },

  deauthorizeApp: async (id: string): Promise<void> => {
    try {
      await api.delete(`/v1/community/apps/${id}`);
    } catch {}

    const current = await gamesAppsApi.getAuthorizedApps();
    const updated = current.filter((a) => a.id !== id);
    localStorage.setItem(APPS_STORAGE_KEY, JSON.stringify(updated));
  },
};
