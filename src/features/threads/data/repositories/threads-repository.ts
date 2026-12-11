import { threadsDatasource } from '../datasources/threads-datasource';
import {
  filterThreadsByName,
  patchThread,
  removeThread,
  upsertThread,
  upsertThreadMessage,
} from '../../domain/usecases/thread-collection';
import type { ThreadsRepository } from '../../domain/repositories/threads-repository';
import type { ColonyMessage, ColonyThread } from '@/features/chat/domain/entities/chat-types';

function readThreadCache(channelId: string): ColonyThread[] | null {
  const saved = localStorage.getItem(`anticeil_threads_${channelId}`);
  if (!saved) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null;
  }
}

function writeThreadCache(channelId: string, threads: ColonyThread[]): void {
  localStorage.setItem(`anticeil_threads_${channelId}`, JSON.stringify(threads));
}

export const threadsApi: ThreadsRepository = {
  async getThreads(channelId, search) {
    try {
      const res = await threadsDatasource.getThreads(channelId, search);
      if (Array.isArray(res)) {
        writeThreadCache(channelId, res);
        return res;
      }
    } catch {}

    const cached = readThreadCache(channelId);
    if (cached) return filterThreadsByName(cached, search);
    return [];
  },

  async createThread(channelId, payload) {
    const res = await threadsDatasource.createThread(channelId, payload);
    if (!res || !res.id) {
      throw new Error('Failed to create thread');
    }
    const current = (await threadsApi.getThreads(channelId)) || [];
    writeThreadCache(channelId, upsertThread(current, res));
    return res;
  },

  async getThreadMessages(threadId) {
    try {
      const res = await threadsDatasource.getThreadMessages(threadId);
      if (Array.isArray(res)) {
        localStorage.setItem(`anticeil_thread_msgs_${threadId}`, JSON.stringify(res));
        return res;
      }
    } catch {}

    const saved = localStorage.getItem(`anticeil_thread_msgs_${threadId}`);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {}
    }
    return [];
  },

  async sendThreadMessage(threadId, payloadOrChannelId, maybePayload) {
    const payload = typeof payloadOrChannelId === 'string' ? maybePayload || {} : payloadOrChannelId;
    const channelId = typeof payloadOrChannelId === 'string' ? payloadOrChannelId : payload.channelId || '';

    const res = await threadsDatasource.sendThreadMessage(threadId, {
      channelId,
      content: payload.content,
      senderName: payload.senderName,
      senderAvatar: payload.senderAvatar,
      senderRole: payload.senderRole,
      attachments: payload.attachments,
      replyTo: payload.replyTo || null,
    });
    if (!res || !res.id) {
      throw new Error('Failed to send thread message');
    }
    const msgWithReply: ColonyMessage = {
      ...res,
      replyTo: res.replyTo || payload.replyTo || null,
    };
    const current = await threadsApi.getThreadMessages(threadId);
    localStorage.setItem(
      `anticeil_thread_msgs_${threadId}`,
      JSON.stringify(upsertThreadMessage(current, msgWithReply)),
    );
    return msgWithReply;
  },

  async updateThread(channelId, threadId, payload) {
    await threadsDatasource.updateThread(channelId, threadId, payload);
    const cached = readThreadCache(channelId);
    if (cached) writeThreadCache(channelId, patchThread(cached, threadId, payload));
    return { success: true, id: threadId };
  },

  async deleteThread(channelId, threadId) {
    await threadsDatasource.deleteThread(channelId, threadId);
    const cached = readThreadCache(channelId);
    if (cached) writeThreadCache(channelId, removeThread(cached, threadId));
    localStorage.removeItem(`anticeil_thread_msgs_${threadId}`);
    return { success: true, id: threadId };
  },
};
