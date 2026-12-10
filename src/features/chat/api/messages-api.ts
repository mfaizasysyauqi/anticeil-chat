import { api } from '@/lib/api';
import { loadStoredMessages, saveStoredMessages } from '@/chat/chat-defaults';
import type { ColonyMessage, DiscordPollData } from '@/chat/chat-types';
import type { DiscordGifItem } from '@/chat/anticeil-media-data';
import { ANTICEIL_GIF_ITEMS } from '@/chat/anticeil-media-data';

function isNetworkTransportError(err: any): boolean {
  return (
    err instanceof TypeError ||
    /failed to fetch|networkerror|load failed/i.test(String(err?.message || ''))
  );
}

export const messagesApi = {
  async getMessages(channelId: string, opts?: { before?: string; limit?: number }): Promise<ColonyMessage[]> {
    const isOlderPage = Boolean(opts?.before);
    const query = opts
      ? `?${new URLSearchParams({
          ...(opts.before ? { before: opts.before } : {}),
          ...(opts.limit ? { limit: String(opts.limit) } : {}),
        }).toString()}`
      : '';
    try {
      if (channelId.startsWith('dm-')) {
        const parts = channelId.slice(3).split('-').filter(Boolean);
        const reqs = [api.get<ColonyMessage[]>(`/v1/colony/channels/${channelId}/messages${query}`)];
        if (parts.length === 2) {
          reqs.push(
            api.get<ColonyMessage[]>(`/v1/colony/channels/dm-${parts[0]}/messages${query}`).catch(() => []),
            api.get<ColonyMessage[]>(`/v1/colony/channels/dm-${parts[1]}/messages${query}`).catch(() => []),
          );
        }
        const results = await Promise.all(reqs.map((p) => p.catch(() => [])));
        const allMsgs: ColonyMessage[] = [];
        const seen = new Set<string>();
        results.forEach((res) => {
          if (Array.isArray(res)) {
            res.forEach((m) => {
              if (m && m.id && !seen.has(m.id)) {
                seen.add(m.id);
                allMsgs.push(m);
              }
            });
          }
        });
        allMsgs.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        if (!isOlderPage) {
          const stored = loadStoredMessages();
          stored[channelId] = allMsgs;
          saveStoredMessages(stored);
        }
        return allMsgs;
      }

      const res = await api.get<ColonyMessage[]>(`/v1/colony/channels/${channelId}/messages${query}`);
      if (Array.isArray(res) && res.length > 0 && !isOlderPage) {
        const stored = loadStoredMessages();
        stored[channelId] = res;
        saveStoredMessages(stored);
        return res;
      }
      if (Array.isArray(res) && isOlderPage) {
        return res;
      }
    } catch {}
    if (isOlderPage) return [];
    const stored = loadStoredMessages();
    return stored[channelId] || [];
  },

  async sendMessage(
    channelId: string,
    payload: Partial<ColonyMessage> & {
      isGameInvite?: boolean;
      isAgeRestrictedCommand?: boolean;
      isSpam?: boolean;
      sensitivity?: 'mature' | 'graphic';
    },
  ): Promise<ColonyMessage> {
    const fallbackMsg: ColonyMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      channelId,
      senderId: payload.senderId || 'me',
      senderName: payload.senderName || 'Anonymous',
      senderEmail: payload.senderEmail || '',
      senderAvatar: payload.senderAvatar ?? null,
      senderRole: (payload.senderRole as any) || 'member',
      content: payload.content || '',
      attachments: payload.attachments,
      poll: payload.poll,
      replyTo: payload.replyTo || null,
      reactions: {},
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await api.request<any>('POST', `/v1/colony/channels/${channelId}/messages`, {
        ...payload,
        channelId,
      });
      if (res && res.queuedAsMessageRequest) {
        return res;
      }
      if (res && res.id) {
        const msgWithReply: ColonyMessage = {
          ...res,
          replyTo: res.replyTo || payload.replyTo || null,
        };
        const stored = loadStoredMessages();
        stored[channelId] = [...(stored[channelId] || []).filter((m) => m.id !== msgWithReply.id), msgWithReply];
        saveStoredMessages(stored);
        return msgWithReply;
      }
    } catch (err: any) {
      // Only fall back to local cache for genuine network transport errors, never for 403/400 policy rejections
      if (!isNetworkTransportError(err)) {
        throw err;
      }
    }

    const stored = loadStoredMessages();
    stored[channelId] = [...(stored[channelId] || []), fallbackMsg];
    saveStoredMessages(stored);
    return fallbackMsg;
  },

  async editMessage(
    messageId: string,
    content: string,
    channelId?: string,
  ): Promise<{ success: boolean; id: string; content: string; editedAt: string }> {
    let editedAt = new Date().toISOString();
    try {
      const res = await api.request<{ success: boolean; id: string; content: string; editedAt?: string }>(
        'PATCH',
        `/v1/colony/messages/${messageId}`,
        { content, channelId },
      );
      if (res?.editedAt) editedAt = res.editedAt;
    } catch (err: any) {
      if (!isNetworkTransportError(err)) throw err;
    }
    const stored = loadStoredMessages();
    for (const chId in stored) {
      stored[chId] = stored[chId].map((m) =>
        m.id === messageId ? { ...m, content, editedAt } : m,
      );
    }
    saveStoredMessages(stored);
    return { success: true, id: messageId, content, editedAt };
  },

  async deleteMessage(messageId: string, scope: 'me' | 'everyone' = 'everyone'): Promise<{ success: boolean; id: string }> {
    try {
      await api.request('DELETE', `/v1/colony/messages/${messageId}?scope=${scope}`);
    } catch (err: any) {
      if (!isNetworkTransportError(err)) throw err;
    }
    const stored = loadStoredMessages();
    for (const chId in stored) {
      stored[chId] = stored[chId].filter((m) => m.id !== messageId);
    }
    saveStoredMessages(stored);
    return { success: true, id: messageId };
  },

  async toggleReaction(
    messageId: string,
    emoji: string,
    userId: string,
    isSuper = false,
  ): Promise<{
    id: string;
    channelId?: string;
    reactions: Record<string, string[]>;
    superReactions?: Record<string, string[]>;
  }> {
    try {
      const res = await api.request<{
        id: string;
        channelId?: string;
        reactions: Record<string, string[]>;
        superReactions?: Record<string, string[]>;
      }>(
        'POST',
        `/v1/colony/messages/${messageId}/reactions`,
        { emoji, userId, isSuper },
      );
      if (res && res.reactions) {
        return res;
      }
    } catch (err: any) {
      if (!isNetworkTransportError(err)) throw err;
    }
    const stored = loadStoredMessages();
    let targetMsg: ColonyMessage | null = null;
    for (const chId in stored) {
      const msg = stored[chId].find((m) => m.id === messageId);
      if (msg) {
        targetMsg = msg;
        const targetMap = isSuper ? (msg.superReactions || {}) : (msg.reactions || {});
        const users = targetMap[emoji] || [];
        if (users.includes(userId)) {
          targetMap[emoji] = users.filter((u) => u !== userId);
          if (targetMap[emoji].length === 0) {
            delete targetMap[emoji];
          }
        } else {
          targetMap[emoji] = [...users, userId];
        }
        if (isSuper) {
          msg.superReactions = targetMap;
        } else {
          msg.reactions = targetMap;
        }
        break;
      }
    }
    saveStoredMessages(stored);
    return {
      id: messageId,
      channelId: targetMsg?.channelId,
      reactions: targetMsg?.reactions || {},
      superReactions: targetMsg?.superReactions || {},
    };
  },

  async votePoll(
    messageId: string,
    answerIds: (string | number)[],
    userId: string,
    channelId?: string,
  ): Promise<{ id: string; channelId?: string; poll?: DiscordPollData }> {
    try {
      await api.post(`/v1/colony/messages/${messageId}/poll-vote`, {
        answerIds,
        userId,
        channelId,
      });
    } catch {}

    const stored = loadStoredMessages();
    let targetMsg: ColonyMessage | null = null;
    const strAnswerIds = answerIds.map(String);

    for (const chId in stored) {
      const msg = stored[chId].find((m) => m.id === messageId);
      if (msg) {
        targetMsg = msg;
        const poll = msg.poll || msg.attachments?.find((a) => a.type === 'poll')?.pollData;
        if (poll) {
          const updatedAnswers = poll.answers.map((ans) => {
            const isSelected = strAnswerIds.includes(String(ans.id));
            const existingVotes = (ans.votes || []).filter((u) => u !== userId);
            return {
              ...ans,
              votes: isSelected ? [...existingVotes, userId] : existingVotes,
            };
          });
          const updatedPoll = { ...poll, answers: updatedAnswers };
          msg.poll = updatedPoll;
          if (msg.attachments) {
            msg.attachments = msg.attachments.map((att) =>
              att.type === 'poll' ? { ...att, pollData: updatedPoll } : att
            );
          }
        }
        break;
      }
    }

    saveStoredMessages(stored);
    return {
      id: messageId,
      channelId: targetMsg?.channelId || channelId,
      poll: targetMsg?.poll,
    };
  },

  async getPinnedMessages(channelId: string): Promise<ColonyMessage[]> {
    try {
      const res = await api.get<ColonyMessage[]>(`/v1/colony/channels/${channelId}/pins`);
      if (Array.isArray(res)) return res;
    } catch {}
    const stored = loadStoredMessages();
    const list = stored[channelId] || [];
    return list.filter((m) => m.isPinned);
  },

  async togglePinMessage(
    messageId: string,
    channelId: string,
    userName?: string,
  ): Promise<ColonyMessage> {
    try {
      const res = await api.post<ColonyMessage>(`/v1/colony/messages/${messageId}/pin`, {
        userName,
      });
      if (res && res.id) {
        const stored = loadStoredMessages();
        const list = stored[channelId] || [];
        stored[channelId] = list.map((m) => (m.id === messageId ? { ...m, ...res } : m));
        saveStoredMessages(stored);
        return res;
      }
    } catch {}

    const stored = loadStoredMessages();
    const list = stored[channelId] || [];
    let updatedMsg: ColonyMessage | null = null;
    stored[channelId] = list.map((m) => {
      if (m.id === messageId) {
        const nextPinned = !m.isPinned;
        updatedMsg = {
          ...m,
          isPinned: nextPinned,
          pinnedAt: nextPinned ? new Date().toISOString() : null,
          pinnedBy: nextPinned ? (userName || 'You') : null,
        };
        return updatedMsg;
      }
      return m;
    });
    saveStoredMessages(stored);
    return updatedMsg || ({ id: messageId } as ColonyMessage);
  },

  async claimGift(messageId: string, userName?: string): Promise<{ success: boolean }> {
    try {
      const res = await api.post<{ success: boolean }>(`/v1/colony/messages/${messageId}/claim-gift`, { userName });
      return res || { success: true };
    } catch {
      return { success: false };
    }
  },

  async searchGifs(query: string = '', limit: number = 30): Promise<DiscordGifItem[]> {
    const q = query.trim();
    // 1. Primary: Colony Backend GIF search endpoint (uses Tenor/Giphy env secrets server-side + fallback catalog)
    try {
      const res = await api.get<DiscordGifItem[]>(`/v1/colony/gifs/search?q=${encodeURIComponent(q)}&limit=${limit}`);
      if (Array.isArray(res) && res.length > 0) {
        return res;
      }
    } catch {}

    // 2. Fallback to offline built-in catalog items when server unreachable
    if (q) {
      return ANTICEIL_GIF_ITEMS.filter(
        (g) => g.title.toLowerCase().includes(q.toLowerCase()) || g.category.toLowerCase().includes(q.toLowerCase())
      );
    }
    return ANTICEIL_GIF_ITEMS;
  },
};

