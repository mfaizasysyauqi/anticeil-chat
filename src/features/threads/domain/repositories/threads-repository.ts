import type { ColonyMessage, ColonyThread } from '@/features/chat/domain/entities/chat-types';

export interface CreateThreadInput {
  name: string;
  creatorName?: string;
  creatorAvatar?: string | null;
  initialMessage?: string;
}

export interface ThreadsRepository {
  getThreads: (channelId: string, search?: string) => Promise<ColonyThread[]>;
  createThread: (channelId: string, payload: CreateThreadInput) => Promise<ColonyThread>;
  getThreadMessages: (threadId: string) => Promise<ColonyMessage[]>;
  sendThreadMessage: (
    threadId: string,
    payloadOrChannelId: string | Partial<ColonyMessage>,
    maybePayload?: Partial<ColonyMessage>,
  ) => Promise<ColonyMessage>;
  updateThread: (
    channelId: string,
    threadId: string,
    payload: { name?: string },
  ) => Promise<{ success: boolean; id: string }>;
  deleteThread: (channelId: string, threadId: string) => Promise<{ success: boolean; id: string }>;
}
