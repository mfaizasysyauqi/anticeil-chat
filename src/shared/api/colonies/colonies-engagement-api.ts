import { api } from '@/core/network/api';
import { translate as t } from '@/core/i18n';
import { loadStoredChannels, loadStoredMessages } from '@/shared/storage/chat-storage';
import { loadStoredColonies, saveStoredColonies } from '@/shared/contracts/colonies/colony';
import type { Colony, ColonyInvitePreview, ColonyStats, ColonyInsights, ColonyMember } from '@/core/types';
import { membersApi } from '@/shared/api/members/members-api';
import { recordAudit } from './colonies-audit';
import { extractInviteCode } from '@/shared/contracts/colonies/extract-invite-code';
import { getCurrentAuthUser, inviteRequest } from './colonies-api-helpers';

export const coloniesEngagementApi = {
  // ── Engagement / Stats ────────────────────────────────────────────────
  async getHubStats(colonyId: string): Promise<ColonyStats> {
    try {
      const res = await api.get<ColonyStats>(`/v1/colony/colonies/${colonyId}/stats`);
      if (res && typeof res.totalMessages === 'number') {
        return res;
      }
    } catch {}
    const storedChannels = loadStoredChannels().filter((c) => (c.colonyId || 'anticeil') === colonyId);
    const storedMessages = loadStoredMessages();
    let totalMessages = 0;
    let botMessages = 0;
    const channelActivity: Array<{ channelId: string; channelName: string; messageCount: number }> = [];

    for (const ch of storedChannels) {
      const msgs = storedMessages[ch.id] || [];
      totalMessages += msgs.length;
      botMessages += msgs.filter((m) => m.senderRole === 'bot').length;
      channelActivity.push({
        channelId: ch.id,
        channelName: ch.name,
        messageCount: msgs.length,
      });
    }

    channelActivity.sort((a, b) => b.messageCount - a.messageCount);

    return {
      totalMessages,
      totalChannels: storedChannels.length,
      totalMembers: 0,
      totalBots: 0,
      botMessages,
      channelActivity,
    };
  },

  async getColonyInsights(colonyId: string, days = 30): Promise<ColonyInsights> {
    try {
      const res = await api.get<ColonyInsights>(`/v1/colonies/${colonyId}/insights?days=${days}`);
      if (res && res.overview) {
        return res;
      }
    } catch {
      try {
        const res2 = await api.get<ColonyInsights>(`/v1/colony/colonies/${colonyId}/insights?days=${days}`);
        if (res2 && res2.overview) {
          return res2;
        }
      } catch {}
    }

    // Return empty insights when no data is available (no fake dummy metrics)
    return {
      hubId: colonyId,
      timeRangeDays: days,
      overview: {
        totalMembers: 0,
        communicators: 0,
        communicatorsTrend: '0%',
        memberRetention: '0%',
        memberRetentionTrend: '0%',
        welcomeCompletion: '0%',
        welcomeCompletionTrend: '0%',
        announcementViews: 0,
        announcementViewsTrend: '0%',
        engagementScore: 0,
      },
      dailyActivity: [],
      hourlyDistribution: [],
      channelBreakdown: [],
      peakHoursSummary: '-',
    };
  },

  async getInvite(inviteCode: string): Promise<ColonyInvitePreview> {
    const code = extractInviteCode(inviteCode) || inviteCode.trim();
    try {
      return await inviteRequest<ColonyInvitePreview>(
        `/v1/colony/invites/${encodeURIComponent(code)}`,
      );
    } catch (err: any) {
      return {
        valid: false,
        code,
        errorCode: err?.code || 'INVITE_NOT_FOUND',
        message: err?.message || t('Kode undangan tidak ditemukan atau sudah dicabut.'),
      };
    }
  },

  async getDiscoverColonies(params?: { q?: string; category?: string }): Promise<Colony[]> {
    try {
      const queryParams = new URLSearchParams();
      if (params?.q) queryParams.set('q', params.q);
      if (params?.category) queryParams.set('category', params.category);
      const qs = queryParams.toString();
      const res = await api.get<Colony[]>(`/v1/colony/colonies/discover${qs ? `?${qs}` : ''}`);
      if (Array.isArray(res)) {
        return res.filter((c) =>
          c.id !== 'anticeil' &&
          c.id !== 'direct-messages' &&
          c.isPublic !== false &&
          c.visibility !== 'private'
        );
      }
    } catch {}
    const stored = loadStoredColonies();
    return stored.filter((h) =>
      h.id !== 'anticeil' &&
      h.id !== 'direct-messages' &&
      h.isPublic !== false &&
      h.visibility !== 'private'
    );
  },

  async joinColony(colonyOrId: Colony | string): Promise<Colony> {
    const colonyId = typeof colonyOrId === 'string' ? colonyOrId : colonyOrId.id;
    const inviteCode = typeof colonyOrId === 'object' ? colonyOrId.inviteCode : undefined;
    const user = getCurrentAuthUser();

    const res = await inviteRequest<{ success: boolean; colony: Colony }>('/v1/colony/colonies/join', {
      method: 'POST',
      body: JSON.stringify({
        colonyId,
        ...(inviteCode ? { inviteCode } : {}),
        userId: user?.id,
        email: user?.email,
        user,
      }),
    });
    if (res?.colony && res.colony.id) {
      const stored = loadStoredColonies();
      const joinedItem: Colony = { ...res.colony, role: res.colony.role || ('member' as const) };
      const next = [...stored.filter((c) => c.id !== res.colony.id), joinedItem];
      saveStoredColonies(next);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
      return joinedItem;
    }
    throw new Error('Gagal bergabung ke colony');
  },

  /**
   * SSO & Corporate Domain Capture (JIT Auto-Provisioning)
   * Matches user's email domain with Royal Tier Colonies with SSO enabled.
   */
  async checkAndAutoJoinSSO(email: string, user?: any): Promise<Colony[]> {
    if (!email || !email.includes('@')) return [];
    const domain = email.split('@')[1]?.toLowerCase().trim();
    if (!domain) return [];

    try {
      const res = await api.request<{ success: boolean; joinedColonies: Colony[] }>(
        'POST',
        '/v1/colony/sso/auto-join',
        { email, user },
      );
      if (res?.success && Array.isArray(res.joinedColonies) && res.joinedColonies.length > 0) {
        const stored = loadStoredColonies();
        const joinedMap = new Map(res.joinedColonies.map((c) => [c.id, { ...c, role: 'member' as const }]));
        const updated = [...stored.filter((c) => !joinedMap.has(c.id)), ...Array.from(joinedMap.values())];
        saveStoredColonies(updated);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('anticeil_colonies_changed'));
        }
        return res.joinedColonies;
      }
      return [];
    } catch {
      return [];
    }
  },

  /**
   * Verify DNS TXT record for Royal Tier Colony domain capture
   */
  async verifyColonyDomain(colonyId: string, domain: string): Promise<{ success: boolean; domainVerified: boolean; token?: string }> {
    const res = await api.request<{ success: boolean; domainVerified: boolean; token?: string; message?: string; error?: string }>(
      'POST',
      `/v1/colony/colonies/${colonyId}/verify-domain`,
      { domain },
    );
    if (res?.success) {
      const stored = loadStoredColonies();
      const updated = stored.map((c) =>
        c.id === colonyId
          ? { ...c, domainVerified: true, domainVerificationToken: res.token || c.domainVerificationToken }
          : c,
      );
      saveStoredColonies(updated);
    }
    return res;
  },

  async joinHub(
    inviteCode: string,
    targetColonyId?: string,
    captchaProof?: { challengeToken?: string; challengeAnswer?: string; turnstileToken?: string },
  ): Promise<Colony> {
    const normalizedCode = extractInviteCode(inviteCode) || inviteCode.trim();
    const user = getCurrentAuthUser();
    const res = await inviteRequest<{ success: boolean; colony: Colony }>('/v1/colony/colonies/join', {
      method: 'POST',
      body: JSON.stringify({
        ...(targetColonyId ? { colonyId: targetColonyId } : {}),
        inviteCode: normalizedCode,
        ...(captchaProof || {}),
        userId: user?.id,
        email: user?.email,
        user,
      }),
    });
    if (res?.colony && res.colony.id) {
      const stored = loadStoredColonies();
      const joinedItem: Colony = { ...res.colony, role: res.colony.role || ('member' as const) };
      const next = [...stored.filter((h) => h.id !== joinedItem.id), joinedItem];
      saveStoredColonies(next);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
      return joinedItem;
    }
    throw new Error('Kode undangan tidak valid atau colony tidak ditemukan');
  },

  // ── Colony Blueprint & Server Templates ────────────────────────────
  async getTemplate(code: string): Promise<any> {
    try {
      return await api.get<any>(`/v1/colony/templates/${code}`);
    } catch {
      return null;
    }
  },

  async syncColonyTemplate(
    colonyId: string,
    payload: { name: string; description: string; code?: string }
  ): Promise<any> {
    try {
      const res = await api.post<any>(`/v1/colony/colonies/${colonyId}/template`, payload);
      recordAudit(colonyId, 'TEMPLATE_SYNC', 'Admin', payload.name, payload);
      return res;
    } catch {
      const stored = loadStoredColonies();
      const updated = stored.map((c) =>
        c.id === colonyId
          ? {
              ...c,
              templateSettings: {
                name: payload.name,
                description: payload.description,
                code: payload.code || `tpl-${colonyId.substring(0, 6)}`,
                lastSyncedAt: new Date().toISOString(),
              },
            }
          : c
      );
      saveStoredColonies(updated);
      return { success: true, templateSettings: payload };
    }
  },

  async deleteColonyTemplate(colonyId: string): Promise<{ success: boolean }> {
    try {
      await api.delete(`/v1/colony/colonies/${colonyId}/template`);
    } catch {}
    const stored = loadStoredColonies();
    const updated = stored.map((c) => (c.id === colonyId ? { ...c, templateSettings: undefined } : c));
    saveStoredColonies(updated);
    recordAudit(colonyId, 'TEMPLATE_DELETE', 'Admin', colonyId);
    return { success: true };
  },

  async useTemplate(code: string, payload?: { name?: string }): Promise<Colony> {
    try {
      const res = await api.post<Colony>(`/v1/colony/templates/${code}/use`, payload || {});
      if (res && res.id) {
        const stored = loadStoredColonies();
        saveStoredColonies([...stored, res]);
        return res;
      }
    } catch {}
    const newColony: Colony = {
      id: `hub_${Date.now()}`,
      name: payload?.name || t('Colony dari Template'),
      description: t('Dibuat dari template colony komunitas'),
      iconType: 'initials',
      initials: (payload?.name || 'SV').slice(0, 2).toUpperCase(),
      role: 'owner',
      color: 'bg-success-solid',
    };
    const stored = loadStoredColonies();
    saveStoredColonies([...stored, newColony]);
    return newColony;
  },

  async inviteMemberByUsername(
    _colonyId: string,
    username: string,
  ): Promise<{ found: boolean; alreadyMember?: boolean; user?: ColonyMember }> {
    const members = await membersApi.getMembers();
    const cleanUser = username.trim().replace(/^@/, '').toLowerCase();
    const found = members.find(
      (m) =>
        (m.username && m.username.toLowerCase() === cleanUser) ||
        m.name.toLowerCase() === cleanUser ||
        m.email.toLowerCase().startsWith(cleanUser),
    );
    if (found) {
      return { found: true, user: found };
    }
    return { found: false };
  },
};
