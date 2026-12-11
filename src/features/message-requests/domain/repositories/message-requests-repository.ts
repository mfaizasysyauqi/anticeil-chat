import type { MessageRequestItem } from '../entities/index';

export interface CreateMessageRequestInput {
  receiverId: string;
  initialMessage?: string;
  isSpam?: boolean;
  mutualServers?: number;
}

export interface MessageRequestsRepository {
  getMessageRequests: () => Promise<MessageRequestItem[]>;
  createMessageRequest: (
    payload: CreateMessageRequestInput,
  ) => Promise<{ success: boolean; id: string }>;
  acceptMessageRequest: (id: string) => Promise<{ success: boolean; id: string }>;
  ignoreMessageRequest: (id: string) => Promise<{ success: boolean; id: string }>;
  spamMessageRequest: (id: string) => Promise<{ success: boolean; id: string }>;
  deleteMessageRequest: (id: string) => Promise<{ success: boolean; id: string }>;
}
