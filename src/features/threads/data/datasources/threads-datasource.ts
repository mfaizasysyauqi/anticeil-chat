import { api } from '@/core/network/api';
import type { ColonyMessage, ColonyThread } from '@/features/chat/domain/entities/chat-types';
import type { CreateThreadInput } from '../../domain/repositories/threads-repository';

export const threadsDatasource = {
  getThreads: (channelId: string, search?: string) =>
    api.get<ColonyThread[]>(`/v1/colony/channels/${channelId}/threads`, {
      params: search ? { search } : undefined,
    }),

  createThread: (channelId: string, payload: CreateThreadInput) =>
    api.post<ColonyThread>(`/v1/colony/channels/${channelId}/threads`, payload),

  getThreadMessages: (threadId: string) =>
    api.get<ColonyMessage[]>(`/v1/colony/threads/${threadId}/messages`),

  sendThreadMessage: (threadId: string, payload: Record<string, unknown>) =>
    api.post<ColonyMessage>(`/v1/colony/threads/${threadId}/messages`, payload),

  updateThread: (channelId: string, threadId: string, payload: { name?: string }) =>
    api.put(`/v1/colony/channels/${channelId}/threads/${threadId}`, payload),

  deleteThread: (channelId: string, threadId: string) =>
    api.delete(`/v1/colony/channels/${channelId}/threads/${threadId}`),
};
