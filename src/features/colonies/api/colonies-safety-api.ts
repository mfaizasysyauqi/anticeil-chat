import { api } from '@/core/network/api';
import type { ColonySafetySettings } from '@/features/colonies/domain/entities/colony';
import { loadStoredColonies, saveStoredColonies } from '@/features/chat/data/chat-defaults';
import type { ColonyAuditEntry } from '@/features/chat/domain/entities/chat-types';
import { inviteRequest } from './colonies-api-helpers';

export const coloniesSafetyApi = {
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

  async getColonyReports(colonyId: string): Promise<import('@/features/chat/domain/entities/chat-types').ColonyModReport[]> {
    try {
      const res = await inviteRequest<import('@/features/chat/domain/entities/chat-types').ColonyModReport[]>(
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
  ): Promise<{ success: boolean; report: import('@/features/chat/domain/entities/chat-types').ColonyModReport }> {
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
  ): Promise<{ success: boolean; report?: import('@/features/chat/domain/entities/chat-types').ColonyModReport }> {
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
};
