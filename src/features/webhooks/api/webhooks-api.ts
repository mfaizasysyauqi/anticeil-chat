import { api } from '@/lib/api';

export interface ColonyWebhook {
  id: string;
  colonyId: string;
  colonyName?: string;
  colonyIcon?: string | null;
  channelId: string;
  channelName?: string;
  name: string;
  avatarUrl?: string | null;
  token: string;
  url: string;
  createdAt: string;
}

export interface FollowedChannelItem {
  id: string;
  colonyId: string;
  targetChannelId: string;
  targetChannelName?: string;
  sourceChannelId: string;
  sourceChannelName: string;
  sourceColonyId: string;
  sourceColonyName: string;
  createdAt: string;
}

export interface AnnouncementChannelOption {
  id: string;
  name: string;
  description?: string;
  colonyId: string;
  colonyName: string;
  colonyIcon?: string | null;
  type: string;
  isAnnouncement?: boolean;
}

export const webhooksApi = {
  getMyWebhooks: async (): Promise<ColonyWebhook[]> => {
    try {
      const res = await api.get<ColonyWebhook[]>('/v1/community/my-webhooks');
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  getColonyWebhooks: async (colonyId: string): Promise<ColonyWebhook[]> => {
    try {
      const res = await api.get<ColonyWebhook[]>(`/v1/colonies/${colonyId}/webhooks`);
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  createColonyWebhook: async (
    colonyId: string,
    payload: { name: string; channelId: string; avatarUrl?: string },
  ): Promise<ColonyWebhook | null> => {
    try {
      return await api.post<ColonyWebhook>(`/v1/colonies/${colonyId}/webhooks`, payload);
    } catch {
      return null;
    }
  },

  updateColonyWebhook: async (
    colonyId: string,
    webhookId: string,
    payload: Partial<ColonyWebhook>,
  ): Promise<ColonyWebhook | null> => {
    try {
      return await api.put<ColonyWebhook>(`/v1/colonies/${colonyId}/webhooks/${webhookId}`, payload);
    } catch {
      return null;
    }
  },

  deleteColonyWebhook: async (colonyId: string, webhookId: string): Promise<boolean> => {
    try {
      await api.delete(`/v1/colonies/${colonyId}/webhooks/${webhookId}`);
      return true;
    } catch {
      return false;
    }
  },

  sendTestWebhook: async (
    webhookUrl: string,
    payload: { content: string; username?: string; avatar_url?: string },
  ): Promise<boolean> => {
    try {
      // If it's a relative URL, prepend origin or api prefix
      const targetUrl = webhookUrl.startsWith('http')
        ? webhookUrl
        : `${typeof window !== 'undefined' ? window.location.origin : ''}${webhookUrl}`;

      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // ── Followed Channels CRUD ──────────────────────────────────────────────
  getAnnouncementChannels: async (): Promise<AnnouncementChannelOption[]> => {
    try {
      const res = await api.get<AnnouncementChannelOption[]>('/v1/colony/announcement-channels');
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  getFollowedChannels: async (colonyId: string, channelId?: string): Promise<FollowedChannelItem[]> => {
    try {
      const qs = channelId ? `?channelId=${encodeURIComponent(channelId)}` : '';
      const res = await api.get<FollowedChannelItem[]>(`/v1/colonies/${colonyId}/followed-channels${qs}`);
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  followChannel: async (payload: {
    sourceChannelId: string;
    sourceColonyId?: string;
    sourceChannelName?: string;
    sourceColonyName?: string;
    targetColonyId: string;
    targetChannelId: string;
    targetChannelName?: string;
  }): Promise<FollowedChannelItem | null> => {
    try {
      return await api.post<FollowedChannelItem>(`/v1/channels/${payload.sourceChannelId}/follow`, payload);
    } catch {
      return null;
    }
  },

  updateFollowedChannel: async (
    colonyId: string,
    followId: string,
    payload: { targetChannelId: string; targetChannelName?: string },
  ): Promise<FollowedChannelItem | null> => {
    try {
      return await api.put<FollowedChannelItem>(`/v1/colonies/${colonyId}/followed-channels/${followId}`, payload);
    } catch {
      return null;
    }
  },

  unfollowChannel: async (colonyId: string, followId: string): Promise<boolean> => {
    try {
      await api.delete(`/v1/colonies/${colonyId}/followed-channels/${followId}`);
      return true;
    } catch {
      return false;
    }
  },
};
