import { api } from '@/core/network/api';
import type {
  AnnouncementChannelOption,
  ColonyWebhook,
  CreateWebhookInput,
  FollowChannelInput,
  FollowChannelTestResult,
  FollowedChannelItem,
  UpdateFollowedChannelInput,
  WebhookDeliveryPayload,
  WebhookDeliveryResult,
} from '@/shared/contracts/webhooks/webhook';

export const webhooksDatasource = {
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
    payload: CreateWebhookInput,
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
      return await api.request<ColonyWebhook>(
        'PUT',
        `/v1/colonies/${colonyId}/webhooks/${webhookId}`,
        payload,
      );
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

  postWebhookPayload: async (
    targetUrl: string,
    payload: WebhookDeliveryPayload,
  ): Promise<WebhookDeliveryResult> => {
    try {
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
      const res = await api.get<FollowedChannelItem[]>(
        `/v1/colonies/${colonyId}/followed-channels${qs}`,
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  followChannel: async (payload: FollowChannelInput): Promise<FollowedChannelItem | null> => {
    try {
      return await api.request<FollowedChannelItem>(
        'POST',
        `/v1/channels/${payload.sourceChannelId}/follow`,
        payload,
      );
    } catch {
      return null;
    }
  },

  updateFollowedChannel: async (
    colonyId: string,
    followId: string,
    payload: UpdateFollowedChannelInput,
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
  ): Promise<FollowChannelTestResult> => {
    try {
      return await api.request<FollowChannelTestResult>(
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
