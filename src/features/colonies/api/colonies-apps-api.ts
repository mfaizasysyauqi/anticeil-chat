import { api } from '@/core/network/api';
import type { ColonyOnboarding, ColonyApp } from '@/features/colonies/domain/entities/colony';
import { loadStoredColonies, saveStoredColonies } from '@/features/chat/data/chat-defaults';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { coloniesInvitesAssetsApi } from './colonies-invites-assets-api';
import { recordAudit } from './colonies-audit';

export const coloniesAppsApi = {
  // ── Server Invitations ────────────────────────────────────────────────
  getServerInvitations: coloniesInvitesAssetsApi.getServerInvitations,
  inviteUserToServer: coloniesInvitesAssetsApi.inviteUserToServer,
  acceptServerInvitation: coloniesInvitesAssetsApi.acceptServerInvitation,
  rejectServerInvitation: coloniesInvitesAssetsApi.rejectServerInvitation,

  // ── Bot Webhooks ──────────────────────────────────────────────────────
  async testWebhook(payload: {
    channelId?: string;
    channel?: string;
    colonyId?: string;
    botName?: string;
    content: string;
  }): Promise<any> {
    return api.post('/v1/colony/webhook', payload);
  },

  // ── Server Emojis & Stickers ──────────────────────────────────────────
  getUsableEmojis: coloniesInvitesAssetsApi.getUsableEmojis,
  getServerEmojis: coloniesInvitesAssetsApi.getServerEmojis,
  addServerEmoji: coloniesInvitesAssetsApi.addServerEmoji,
  updateServerEmoji: coloniesInvitesAssetsApi.updateServerEmoji,
  deleteServerEmoji: coloniesInvitesAssetsApi.deleteServerEmoji,
  getServerStickers: coloniesInvitesAssetsApi.getServerStickers,
  addServerSticker: coloniesInvitesAssetsApi.addServerSticker,
  updateServerSticker: coloniesInvitesAssetsApi.updateServerSticker,
  deleteServerSticker: coloniesInvitesAssetsApi.deleteServerSticker,
  getServerSounds: coloniesInvitesAssetsApi.getServerSounds,
  addServerSound: coloniesInvitesAssetsApi.addServerSound,
  updateServerSound: coloniesInvitesAssetsApi.updateServerSound,
  deleteServerSound: coloniesInvitesAssetsApi.deleteServerSound,
  playServerSound: coloniesInvitesAssetsApi.playServerSound,

  // ── Server Onboarding & Welcome Screen ──────────────────────────────
  async getColonyOnboarding(id: string): Promise<ColonyOnboarding> {
    try {
      return await api.get<ColonyOnboarding>(`/v1/colony/colonies/${id}/onboarding`);
    } catch {
      const stored = loadStoredColonies();
      const col = stored.find((c) => c.id === id);
      return col?.onboarding || { enabled: false };
    }
  },

  async updateColonyOnboarding(id: string, onboarding: ColonyOnboarding): Promise<ColonyOnboarding> {
    try {
      const res = await api.put<{ success: boolean; onboarding: ColonyOnboarding }>(
        `/v1/colony/colonies/${id}/onboarding`,
        onboarding
      );
      if (res && res.onboarding) return res.onboarding;
    } catch {}
    const stored = loadStoredColonies();
    const updated = stored.map((c) => (c.id === id ? { ...c, onboarding } : c));
    saveStoredColonies(updated);
    recordAudit(id, 'ONBOARDING_UPDATED', 'Admin', id, onboarding);
    return onboarding;
  },

  async completeColonyOnboarding(
    id: string,
    payload?: { answers?: Record<string, string>; agreedRules?: boolean; userId?: string; userName?: string }
  ): Promise<{ success: boolean }> {
    try {
      return await api.post<{ success: boolean }>(`/v1/colony/colonies/${id}/onboarding/complete`, payload || {});
    } catch {
      return { success: true };
    }
  },

  // ── Colony Apps & Bot Ecosystem ───────────────────────────────────────
  async getColonyApps(colonyId: string): Promise<ColonyApp[]> {
    try {
      const res = await api.get<ColonyApp[]>(`/v1/colonies/${colonyId}/apps`);
      if (Array.isArray(res)) return res;
    } catch {
      try {
        const res2 = await api.get<ColonyApp[]>(`/v1/colony/colonies/${colonyId}/apps`);
        if (Array.isArray(res2)) return res2;
      } catch {}
    }
    return [];
  },

  async installColonyApp(
    colonyId: string,
    appId: string,
    appData: Partial<ColonyApp>
  ): Promise<{ success: boolean; app?: ColonyApp }> {
    try {
      const res = await api.post<{ success: boolean; app: ColonyApp }>(
        `/v1/colonies/${colonyId}/apps/${appId}/install`,
        appData
      );
      return res;
    } catch {
      try {
        const res2 = await api.post<{ success: boolean; app: ColonyApp }>(
          `/v1/colony/colonies/${colonyId}/apps/${appId}/install`,
          appData
        );
        return res2;
      } catch {}
    }
    return { success: false };
  },

  async uninstallColonyApp(colonyId: string, appId: string): Promise<{ success: boolean }> {
    try {
      const res = await api.delete<{ success: boolean }>(`/v1/colonies/${colonyId}/apps/${appId}`);
      return res;
    } catch {
      try {
        const res2 = await api.delete<{ success: boolean }>(`/v1/colony/colonies/${colonyId}/apps/${appId}`);
        return res2;
      } catch {}
    }
    return { success: false };
  },

  async updateColonyAppPermissions(
    colonyId: string,
    appId: string,
    updates: {
      permissions?: string[];
      allowedChannels?: string[];
      enabled?: boolean;
      settings?: Record<string, unknown>;
    }
  ): Promise<{ success: boolean }> {
    try {
      const res = await api.put<{ success: boolean }>(
        `/v1/colonies/${colonyId}/apps/${appId}/permissions`,
        updates
      );
      return res;
    } catch {
      try {
        const res2 = await api.put<{ success: boolean }>(
          `/v1/colony/colonies/${colonyId}/apps/${appId}/permissions`,
          updates
        );
        return res2;
      } catch {}
    }
    return { success: false };
  },

  // ── Twitch & YouTube Creator Integrations ─────────────────────────────
  async saveCreatorIntegration(
    colonyId: string,
    provider: 'twitch' | 'youtube',
    payload: {
      accountName?: string;
      channelName?: string;
      channelUrl?: string;
      roleId?: string;
      roleName?: string;
      gracePeriodDays?: number;
      autoAssignRole?: boolean;
      syncEmotes?: boolean;
      notificationChannelId?: string;
      liveAnnouncementsEnabled?: boolean;
    }
  ): Promise<{ ok: boolean; integration?: any; integrations?: Colony['integrations'] }> {
    const res = await api.request<{ ok: boolean; integration?: any; integrations?: Colony['integrations'] }>(
      'PUT',
      `/v1/colonies/${colonyId}/integrations/${provider}`,
      payload
    );
    if (res?.integrations) {
      const stored = loadStoredColonies();
      saveStoredColonies(stored.map((c) => (c.id === colonyId ? { ...c, integrations: res.integrations } : c)));
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
    return res;
  },

  async syncCreatorIntegration(
    colonyId: string,
    provider: 'twitch' | 'youtube',
    payload?: {
      roleId?: string;
      roleName?: string;
      gracePeriodDays?: number;
      syncEmotes?: boolean;
      notificationChannelId?: string;
      customEmotes?: Array<{ name: string; url: string }>;
    }
  ): Promise<{
    ok: boolean;
    integration?: any;
    integrations?: Colony['integrations'];
    role?: { id: string; name: string; created?: boolean };
    syncedMembersCount?: number;
    syncedEmotesCount?: number;
  }> {
    const res = await api.request<any>(
      'POST',
      `/v1/colonies/${colonyId}/integrations/${provider}/sync`,
      payload || {}
    );
    if (res?.integrations) {
      const stored = loadStoredColonies();
      saveStoredColonies(stored.map((c) => (c.id === colonyId ? { ...c, integrations: res.integrations } : c)));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
        if (res.role) window.dispatchEvent(new Event('anticeil_colony_roles_changed'));
      }
    }
    return res;
  },

  async testCreatorAnnouncement(
    colonyId: string,
    provider: 'twitch' | 'youtube',
    payload: { channelId?: string; title?: string; streamUrl?: string }
  ): Promise<{ ok: boolean; message?: any }> {
    return api.request<{ ok: boolean; message?: any }>(
      'POST',
      `/v1/colonies/${colonyId}/integrations/${provider}/announce-test`,
      payload
    );
  },

  async disconnectCreatorIntegration(
    colonyId: string,
    provider: 'twitch' | 'youtube'
  ): Promise<{ ok: boolean; integrations?: Colony['integrations'] }> {
    const res = await api.request<{ ok: boolean; integrations?: Colony['integrations'] }>(
      'DELETE',
      `/v1/colonies/${colonyId}/integrations/${provider}`
    );
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((c) => (c.id === colonyId ? { ...c, integrations: res?.integrations || {} } : c)));
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('anticeil_colonies_changed'));
    return res;
  },
};
