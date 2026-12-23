import { api } from '@/core/network/api';
import type {
  LiveLocationShare,
  LiveLocationStartPayload,
} from '@/features/live-location/domain/entities/live-location';

function base(channelId: string): string {
  return `/v1/colony/channels/${encodeURIComponent(channelId)}/live-location`;
}

export const liveLocationApi = {
  list: async (channelId: string): Promise<LiveLocationShare[]> => {
    const res = await api.request<{ success: boolean; shares: LiveLocationShare[] }>(
      'GET',
      base(channelId),
    );
    return Array.isArray(res?.shares) ? res.shares : [];
  },

  start: async (
    channelId: string,
    payload: LiveLocationStartPayload,
  ): Promise<LiveLocationShare> => {
    const res = await api.request<{ success: boolean; share: LiveLocationShare }>(
      'POST',
      base(channelId),
      payload,
    );
    return res.share;
  },

  update: async (
    channelId: string,
    id: string,
    payload: { latitude: number; longitude: number },
  ): Promise<LiveLocationShare> => {
    const res = await api.request<{ success: boolean; share: LiveLocationShare }>(
      'PUT',
      `${base(channelId)}/${encodeURIComponent(id)}`,
      payload,
    );
    return res.share;
  },

  stop: async (channelId: string, id: string): Promise<void> => {
    await api.request(
      'DELETE',
      `${base(channelId)}/${encodeURIComponent(id)}`,
    );
  },
};
