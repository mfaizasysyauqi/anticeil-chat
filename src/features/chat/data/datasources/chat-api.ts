import { channelsApi } from '@/shared/api/channels/channels-api';
import { messagesApi } from '@/shared/api/chat/messages-api';
import { membersApi } from '@/shared/api/members/members-api';
import { coloniesApi } from '@/shared/api/colonies/colonies-api';
import { threadsApi } from '@/shared/api/threads/threads-repository';;

/**
 * Unified Chat API client for backward compatibility.
 * Composes domain-specific APIs from Feature-First modules:
 * - channelsApi: '@/features/channels'
 * - messagesApi: '@/features/chat'
 * - membersApi:  '@/features/members'
 * - coloniesApi: '@/features/colonies'
 * - threadsApi:  '@/features/threads'
 */
export const chatApi = {
  ...channelsApi,
  ...messagesApi,
  ...membersApi,
  ...coloniesApi,
  ...threadsApi,
};

export const colonyApi = chatApi;
export { channelsApi, messagesApi, membersApi, coloniesApi, threadsApi };
