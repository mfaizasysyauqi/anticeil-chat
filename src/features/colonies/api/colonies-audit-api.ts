import { api } from '@/core/network/api';
import { saveStoredAuditLog } from '@/features/chat/data/chat-defaults';
import type { ColonyAuditEntry } from '@/features/chat/domain/entities/chat-types';
import { inviteRequest } from './colonies-api-helpers';

export const coloniesAuditApi = {
  // ── Audit Log ─────────────────────────────────────────────────────────
  async getAuditLog(
    colonyId: string,
    filters?: { userId?: string; action?: string; q?: string; limit?: number; offset?: number }
  ): Promise<ColonyAuditEntry[]> {
    const params = new URLSearchParams();
    if (filters?.userId && filters.userId !== 'all') params.set('userId', filters.userId);
    if (filters?.action && filters.action !== 'all') params.set('action', filters.action);
    if (filters?.q?.trim()) params.set('q', filters.q.trim());
    if (typeof filters?.limit === 'number') params.set('limit', String(filters.limit));
    if (typeof filters?.offset === 'number') params.set('offset', String(filters.offset));
    const qs = params.toString();

    const res = await inviteRequest<ColonyAuditEntry[]>(
      `/v1/colony/colonies/${colonyId}/audit-log${qs ? `?${qs}` : ''}`,
    );
    if (Array.isArray(res)) {
      if (!qs) saveStoredAuditLog(colonyId, res);
      return res;
    }
    return [];
  },


  async sendTestSystemMessage(
    colonyId: string,
    payload: { kind: 'welcome' | 'boost' | 'tips'; systemChannelId?: string; force?: boolean },
  ): Promise<{ success: boolean; message?: any }> {
    return api.post(`/v1/colony/colonies/${encodeURIComponent(colonyId)}/engagement/test-system-message`, payload);
  },

  async getColonyActivityFeed(colonyId: string): Promise<{
    enabled: boolean;
    colonyId: string;
    items: Array<{
      userId: string;
      userName: string;
      userAvatar?: string | null;
      appId?: string | null;
      title: string;
      subtitle?: string;
      icon?: string;
      type?: string;
      startedAt?: string | null;
    }>;
  }> {
    try {
      const res = await api.get<any>(`/v1/colony/colonies/${encodeURIComponent(colonyId)}/activity-feed`);
      if (res && typeof res === 'object') {
        return {
          enabled: res.enabled !== false,
          colonyId: res.colonyId || colonyId,
          items: Array.isArray(res.items) ? res.items : [],
        };
      }
    } catch {}
    return { enabled: true, colonyId, items: [] };
  },
};
