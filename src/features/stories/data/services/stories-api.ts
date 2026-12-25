import { api } from '@/core/network/api';
import type {
  StoryCreatePayload,
  StoryItem,
  StoryViewerEntry,
} from '@/features/stories/domain/entities/story';

export const storiesApi = {
  list: async (): Promise<StoryItem[]> => {
    const res = await api.request<{ success: boolean; stories: StoryItem[] }>(
      'GET',
      '/v1/users/me/stories',
    );
    return Array.isArray(res?.stories) ? res.stories : [];
  },

  create: async (payload: StoryCreatePayload): Promise<StoryItem> => {
    const res = await api.request<{ success: boolean; story: StoryItem }>(
      'POST',
      '/v1/users/me/stories',
      payload,
    );
    return res.story;
  },

  update: async (
    id: string,
    payload: { caption?: string; privacy?: 'friends' | 'everyone' },
  ): Promise<StoryItem> => {
    const res = await api.request<{ success: boolean; story: StoryItem }>(
      'PUT',
      `/v1/users/me/stories/${encodeURIComponent(id)}`,
      payload,
    );
    return res.story;
  },

  remove: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/users/me/stories/${encodeURIComponent(id)}`);
  },

  markViewed: async (id: string): Promise<void> => {
    await api.request('POST', `/v1/users/me/stories/${encodeURIComponent(id)}/view`, {});
  },

  react: async (id: string, emoji: string): Promise<void> => {
    await api.request('POST', `/v1/users/me/stories/${encodeURIComponent(id)}/reactions`, {
      emoji,
    });
  },

  unreact: async (id: string, emoji: string): Promise<void> => {
    await api.request(
      'DELETE',
      `/v1/users/me/stories/${encodeURIComponent(id)}/reactions/${encodeURIComponent(emoji)}`,
    );
  },

  viewers: async (id: string): Promise<StoryViewerEntry[]> => {
    const res = await api.request<{ success: boolean; viewers: StoryViewerEntry[] }>(
      'GET',
      `/v1/users/me/stories/${encodeURIComponent(id)}/viewers`,
    );
    return Array.isArray(res?.viewers) ? res.viewers : [];
  },
};
