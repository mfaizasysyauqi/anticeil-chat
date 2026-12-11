import { api } from '@/core/network/api';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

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
  enabled?: boolean;
  deliveryCount?: number;
  lastUsedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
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
  enabled?: boolean;
  deliveryCount?: number;
  lastDeliveredAt?: string | null;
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
      return await api.request<ColonyWebhook>('POST', `/v1/colonies/${colonyId}/webhooks`, payload);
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
      return await api.request<ColonyWebhook>('PUT', `/v1/colonies/${colonyId}/webhooks/${webhookId}`, payload);
    } catch {
      return null;
    }
  },

  regenerateWebhookToken: async (
    colonyId: string,
    webhookId: string,
  ): Promise<ColonyWebhook | null> => {
    try {
      return await api.request<ColonyWebhook>(
        'POST',
        `/v1/colonies/${colonyId}/webhooks/${webhookId}/regenerate-token`,
        {},
      );
    } catch {
      return null;
    }
  },

  deleteColonyWebhook: async (colonyId: string, webhookId: string): Promise<boolean> => {
    try {
      await api.request('DELETE', `/v1/colonies/${colonyId}/webhooks/${webhookId}`);
      return true;
    } catch {
      return false;
    }
  },

  sendWebhookPayload: async (
    webhookUrl: string,
    payload: { content?: string; username?: string; avatar_url?: string; embeds?: any[] },
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const targetUrl = webhookUrl.startsWith('http')
        ? webhookUrl
        : `${API_BASE_URL}${webhookUrl}`;

      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        return { ok: false, error: data?.message || data?.error || res.statusText };
      }
      return { ok: true };
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Gagal menghubungi URL webhook.' };
    }
  },

  sendTestWebhook: async (
    webhookUrl: string,
    payload: { content?: string; username?: string; avatar_url?: string; embeds?: any[] },
  ): Promise<boolean> => {
    const res = await webhooksApi.sendWebhookPayload(webhookUrl, payload);
    return res.ok;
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
      return await api.request<FollowedChannelItem>('POST', `/v1/channels/${payload.sourceChannelId}/follow`, payload);
    } catch {
      return null;
    }
  },

  updateFollowedChannel: async (
    colonyId: string,
    followId: string,
    payload: { targetChannelId?: string; targetChannelName?: string; enabled?: boolean },
  ): Promise<FollowedChannelItem | null> => {
    try {
      return await api.request<FollowedChannelItem>(
        'PUT',
        `/v1/colonies/${colonyId}/followed-channels/${followId}`,
        payload,
      );
    } catch {
      return null;
    }
  },

  testFollowedChannel: async (
    colonyId: string,
    followId: string,
  ): Promise<{ ok: boolean; error?: string; follow?: FollowedChannelItem }> => {
    try {
      return await api.request<{ ok: boolean; error?: string; follow?: FollowedChannelItem }>(
        'POST',
        `/v1/colonies/${colonyId}/followed-channels/${followId}/test`,
        {},
      );
    } catch (e: any) {
      return { ok: false, error: e?.message || 'Gagal menguji cross-post saluran.' };
    }
  },

  unfollowChannel: async (colonyId: string, followId: string): Promise<boolean> => {
    try {
      await api.request('DELETE', `/v1/colonies/${colonyId}/followed-channels/${followId}`);
      return true;
    } catch {
      return false;
    }
  },
};
