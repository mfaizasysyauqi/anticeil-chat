import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import type { ColonySafetySettings, ColonyAccessSettings, ColonyApplication } from '@/features/colonies/domain/entities/colony';
import { loadStoredColonies, saveStoredColonies, loadStoredBans, saveStoredBans, saveStoredAuditLog } from '@/chat/chat-defaults';
import type { Colony, ColonyAuditEntry, ColonyBan } from '@/chat/chat-types';
import { inviteRequest } from './colonies-api-helpers';

export const coloniesModerationApi = {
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

  async getTimeouts(colonyId: string): Promise<import('@/chat/chat-types').ColonyTimeout[]> {
    try {
      const res = await api.get<import('@/chat/chat-types').ColonyTimeout[]>(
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
  ): Promise<{ success: boolean; timeout: import('@/chat/chat-types').ColonyTimeout | null }> {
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

  // ── Colony Safety & AutoMod ──────────────────────────────────────────
  async getColonySafety(colonyId: string): Promise<ColonySafetySettings> {
    try {
      const res = await api.get<ColonySafetySettings>(`/v1/colonies/${colonyId}/safety`);
      if (res && (res.autoMod || res.raidProtection)) {
        return res;
      }
    } catch {
      try {
        const res2 = await api.get<ColonySafetySettings>(`/v1/colony/colonies/${colonyId}/safety`);
        if (res2 && (res2.autoMod || res2.raidProtection)) {
          return res2;
        }
      } catch {}
    }
    const colony = loadStoredColonies().find((c) => c.id === colonyId);
    return colony?.safetySettings || {
      raidProtection: { captchaOnJoin: true, raidAlerts: true, autoPauseInvites: false },
      dmSpamProtection: { filterExplicitMedia: true, blockKnownSpam: true, rateLimitNewMembers: true, warnUnverifiedLinks: true, filterInvites: true },
      autoMod: { blockFlaggedWords: true, blockSevereProfanity: false, blockSpamRepeated: false, blockEveryoneMentions: false, customBlocklist: ['free nitro', 'crypto-airdrop', 'steam-gift-card'] },
      permissions: { restrictEveryoneMention: true, disableUploadsUnverified: false, require2faModeration: false },
    };
  },

  async updateColonySafety(colonyId: string, payload: ColonySafetySettings): Promise<ColonySafetySettings> {
    const res = await inviteRequest<ColonySafetySettings>(`/v1/colony/colonies/${colonyId}/safety`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((c) => (c.id === colonyId ? { ...c, safetySettings: res } : c)));
    return res;
  },

  async testAutoMod(
    colonyId: string,
    payload: { content: string; draftSafety?: ColonySafetySettings },
  ): Promise<{ allowed: boolean; rule?: string; matchedKeyword?: string; reason?: string }> {
    return inviteRequest(`/v1/colony/colonies/${encodeURIComponent(colonyId)}/safety/test`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getColonyReports(colonyId: string): Promise<import('@/chat/chat-types').ColonyModReport[]> {
    try {
      const res = await inviteRequest<import('@/chat/chat-types').ColonyModReport[]>(
        `/v1/colony/colonies/${encodeURIComponent(colonyId)}/reports`,
      );
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  async resolveColonyReport(
    colonyId: string,
    reportId: string,
    payload: { status: 'resolved' | 'dismissed'; deleteMessage?: boolean },
  ): Promise<{ success: boolean; report: import('@/chat/chat-types').ColonyModReport }> {
    return inviteRequest(
      `/v1/colony/colonies/${encodeURIComponent(colonyId)}/reports/${encodeURIComponent(reportId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    );
  },

  async reportMessage(
    messageId: string,
    payload: {
      reason: string;
      channelId?: string;
      colonyId?: string;
      content?: string;
      senderId?: string;
      senderName?: string;
    },
  ): Promise<{ success: boolean; report?: import('@/chat/chat-types').ColonyModReport }> {
    return inviteRequest(`/v1/colony/messages/${encodeURIComponent(messageId)}/report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getColonySafetyIncidents(colonyId: string): Promise<ColonyAuditEntry[]> {
    try {
      const res = await api.get<ColonyAuditEntry[]>(`/v1/colony/colonies/${colonyId}/safety/incidents`);
      if (Array.isArray(res)) return res;
    } catch {
      try {
        const res2 = await api.get<ColonyAuditEntry[]>(`/v1/colonies/${colonyId}/safety/incidents`);
        if (Array.isArray(res2)) return res2;
      } catch {}
    }
    return [];
  },

  // ── Colony Server Tag & Badges ──────────────────────────────────────
  async getColonyTag(colonyId: string): Promise<Colony['serverTag']> {
    try {
      const res = await api.get<Colony['serverTag']>(`/v1/colonies/${colonyId}/tag`);
      if (res && res.name) return res;
    } catch {
      try {
        const res2 = await api.get<Colony['serverTag']>(`/v1/colony/colonies/${colonyId}/tag`);
        if (res2 && res2.name) return res2;
      } catch {}
    }
    const colony = loadStoredColonies().find((c) => c.id === colonyId);
    return colony?.serverTag?.name ? colony.serverTag : { name: 'ATLA', badge: 'sword', color: resolveCssVarHex('--accent-teal', '#14b8a6') };
  },

  async updateColonyTag(colonyId: string, serverTag: Colony['serverTag']): Promise<Colony['serverTag']> {
    try {
      const res = await api.put<{ success: boolean; serverTag: Colony['serverTag'] }>(`/v1/colonies/${colonyId}/tag`, serverTag);
      if (res && res.serverTag) {
        const stored = loadStoredColonies();
        saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, serverTag: res.serverTag } : c));
        return res.serverTag;
      }
    } catch {
      try {
        const res2 = await api.put<{ success: boolean; serverTag: Colony['serverTag'] }>(`/v1/colony/colonies/${colonyId}/tag`, serverTag);
        if (res2 && res2.serverTag) {
          const stored = loadStoredColonies();
          saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, serverTag: res2.serverTag } : c));
          return res2.serverTag;
        }
      } catch {}
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, serverTag } : c));
    return serverTag;
  },

  async getColonyAccess(colonyId: string): Promise<ColonyAccessSettings> {
    try {
      const res = await api.get<ColonyAccessSettings>(`/v1/colonies/${colonyId}/access`);
      if (res && typeof res === 'object') return res;
    } catch {
      try {
        const res2 = await api.get<ColonyAccessSettings>(`/v1/colony/colonies/${colonyId}/access`);
        if (res2 && typeof res2 === 'object') return res2;
      } catch {}
    }
    const colony = loadStoredColonies().find((c) => c.id === colonyId);
    return colony?.accessSettings || {
      joinMethod: 'invite_only',
      ageRestricted: false,
      rulesEnabled: true,
      rules: [
        'Be civil and respectful to all members.',
        'No spamming, advertising, or self-promotion without permission.',
        'Keep discussions in relevant channels.'
      ],
      screeningQuestions: [
        { id: 'q1', question: 'Mengapa kamu tertarik bergabung dengan colony ini?', required: true }
      ]
    };
  },

  async updateColonyAccess(colonyId: string, accessSettings: ColonyAccessSettings): Promise<ColonyAccessSettings> {
    try {
      const res = await api.put<{ success: boolean; accessSettings: ColonyAccessSettings }>(`/v1/colonies/${colonyId}/access`, accessSettings);
      if (res && res.accessSettings) {
        const stored = loadStoredColonies();
        saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, accessSettings: res.accessSettings } : c));
        return res.accessSettings;
      }
    } catch {
      try {
        const res2 = await api.put<{ success: boolean; accessSettings: ColonyAccessSettings }>(`/v1/colony/colonies/${colonyId}/access`, accessSettings);
        if (res2 && res2.accessSettings) {
          const stored = loadStoredColonies();
          saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, accessSettings: res2.accessSettings } : c));
          return res2.accessSettings;
        }
      } catch {}
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, accessSettings } : c));
    return accessSettings;
  },

  async getColonyApplications(colonyId: string): Promise<ColonyApplication[]> {
    try {
      const res = await api.get<ColonyApplication[]>(`/v1/colonies/${colonyId}/applications`);
      if (Array.isArray(res)) return res;
    } catch {
      try {
        const res2 = await api.get<ColonyApplication[]>(`/v1/colony/colonies/${colonyId}/applications`);
        if (Array.isArray(res2)) return res2;
      } catch {}
    }
    return [];
  },

  async createColonyApplication(colonyId: string, payload: { answers: Record<string, string>; userId?: string; userName?: string; userAvatar?: string }): Promise<{ success: boolean; application?: ColonyApplication }> {
    try {
      const res = await api.post<{ success: boolean; application?: ColonyApplication }>(`/v1/colonies/${colonyId}/applications`, payload);
      return res;
    } catch {
      try {
        const res2 = await api.post<{ success: boolean; application?: ColonyApplication }>(`/v1/colony/colonies/${colonyId}/applications`, payload);
        return res2;
      } catch {}
    }
    return { success: true };
  },

  async approveColonyApplication(colonyId: string, appId: string): Promise<{ success: boolean }> {
    try {
      const res = await api.post<{ success: boolean }>(`/v1/colonies/${colonyId}/applications/${appId}/approve`, {});
      return res;
    } catch {
      try {
        const res2 = await api.post<{ success: boolean }>(`/v1/colony/colonies/${colonyId}/applications/${appId}/approve`, {});
        return res2;
      } catch {}
    }
    return { success: true };
  },

  async rejectColonyApplication(colonyId: string, appId: string): Promise<{ success: boolean }> {
    try {
      const res = await api.post<{ success: boolean }>(`/v1/colonies/${colonyId}/applications/${appId}/reject`, {});
      return res;
    } catch {
      try {
        const res2 = await api.post<{ success: boolean }>(`/v1/colony/colonies/${colonyId}/applications/${appId}/reject`, {});
        return res2;
      } catch {}
    }
    return { success: true };
  },
};
