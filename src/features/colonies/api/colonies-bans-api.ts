import { api } from '@/core/network/api';
import { loadStoredBans, saveStoredBans } from '@/features/chat/data/chat-defaults';
import type { ColonyBan } from '@/features/chat/domain/entities/chat-types';
import { inviteRequest } from './colonies-api-helpers';

export const coloniesBansApi = {
  // ── Bans & Timeouts Management ────────────────────────────────────────
  async getBans(colonyId: string): Promise<ColonyBan[]> {
    try {
      const res = await inviteRequest<ColonyBan[]>(`/v1/colony/colonies/${colonyId}/bans`);
      if (Array.isArray(res)) {
        saveStoredBans(colonyId, res);
        return res;
      }
    } catch {}
    return loadStoredBans(colonyId);
  },

  async banUser(
    colonyId: string,
    payload: {
      userId: string;
      userName: string;
      userEmail?: string;
      reason: string;
      deleteMessageDays?: number;
    },
  ): Promise<ColonyBan> {
    const res = await inviteRequest<ColonyBan>(`/v1/colony/colonies/${colonyId}/bans`, {
      method: 'POST',
      body: JSON.stringify({
        userId: payload.userId,
        userName: payload.userName,
        userEmail: payload.userEmail,
        reason: payload.reason || 'Melanggar aturan komunitas',
        deleteMessageDays: payload.deleteMessageDays || 0,
      }),
    });
    const stored = loadStoredBans(colonyId);
    saveStoredBans(colonyId, [res, ...stored.filter((b) => b.userId !== payload.userId)]);
    return res;
  },

  async unbanUser(colonyId: string, userId: string): Promise<{ success: boolean; userId: string }> {
    const res = await inviteRequest<{ success: boolean; userId: string }>(
      `/v1/colony/colonies/${colonyId}/bans/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    );
    const stored = loadStoredBans(colonyId);
    saveStoredBans(colonyId, stored.filter((b) => b.userId !== userId && b.id !== userId));
    return res;
  },

  async getTimeouts(colonyId: string): Promise<import('@/features/chat/domain/entities/chat-types').ColonyTimeout[]> {
    try {
      const res = await api.get<import('@/features/chat/domain/entities/chat-types').ColonyTimeout[]>(
        `/v1/colony/colonies/${encodeURIComponent(colonyId)}/timeouts`,
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  async timeoutMember(
    colonyId: string,
    userId: string,
    payload: { durationSeconds: number; reason?: string },
  ): Promise<{ success: boolean; timeout: import('@/features/chat/domain/entities/chat-types').ColonyTimeout | null }> {
    return inviteRequest(
      `/v1/colony/colonies/${encodeURIComponent(colonyId)}/members/${encodeURIComponent(userId)}/timeout`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  async removeMemberTimeout(colonyId: string, userId: string): Promise<{ success: boolean }> {
    return inviteRequest(
      `/v1/colony/colonies/${encodeURIComponent(colonyId)}/members/${encodeURIComponent(userId)}/timeout`,
      { method: 'DELETE' },
    );
  },
};
