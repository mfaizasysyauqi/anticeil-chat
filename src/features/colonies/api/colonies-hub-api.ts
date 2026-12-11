import { getColonyInitials } from '../components/colony-icon';
import { api } from '@/core/network/api';
import { loadStoredColonies, saveStoredColonies } from '@/features/chat/data/chat-defaults';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { inviteRequest, getCurrentAuthUser } from './colonies-api-helpers';
import { recordAudit } from './colonies-audit';

export const coloniesHubApi = {
  // ── Hubs (Servers) & Invites ──────────────────────────────────────────
  async getColonies(userId?: string): Promise<Colony[]> {
    try {
      const token =
        typeof window !== 'undefined'
          ? localStorage.getItem('token') || localStorage.getItem('ap_token')
          : null;
      if (!token) {
        return loadStoredColonies();
      }
      const user = getCurrentAuthUser();
      const currentUserId = (userId && userId !== 'undefined' && userId !== 'null')
        ? userId
        : (user?.id && user.id !== 'undefined' && user.id !== 'null' ? user.id : undefined);
      const params = new URLSearchParams();
      if (currentUserId) params.set('userId', currentUserId);
      if (user?.email) params.set('email', user.email);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await api.request<Colony[]>('GET', `/v1/colony/colonies${qs}`);
      if (Array.isArray(res)) {
        saveStoredColonies(res);
        return res;
      }
    } catch {}
    return loadStoredColonies();
  },

  async createColony(payload: {
    name: string;
    description?: string;
    color?: string;
    icon?: string;
    iconUrl?: string;
    isPublic?: boolean;
    visibility?: 'public' | 'private';
    category?: string;
  }): Promise<Colony> {
    const user = getCurrentAuthUser();
    const newId = `hub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const isPublic = payload.isPublic !== undefined ? payload.isPublic : (payload.visibility === 'public');
    const newColony: Colony = {
      id: newId,
      name: payload.name,
      iconType: payload.iconUrl ? undefined : 'initials',
      iconUrl: payload.iconUrl,
      initials: getColonyInitials(payload.name),
      description: payload.description || '',
      inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
      membersCount: 1,
      color: payload.color || 'bg-accent-indigo',
      role: 'owner',
      tags: ['komunitas', 'anticeil'],
      isPublic,
      visibility: isPublic ? 'public' : 'private',
      accessSettings: {
        joinMethod: isPublic ? 'discoverable' : 'invite_only',
      },
      category: payload.category || 'community',
      emojis: [
        { id: '1', name: 'rocket', char: '🚀' },
        { id: '2', name: 'fire', char: '🔥' },
        { id: '3', name: 'robot', char: '🤖' },
      ],
      boostsCount: 0,
      boostTier: 0,
    };

    const res = await inviteRequest<Colony>('/v1/colony/colonies', {
      method: 'POST',
      body: JSON.stringify({
        ...payload,
        id: newId,
        ownerId: user?.id,
        ownerName: user?.name || user?.firstName,
        ownerUsername: user?.username || user?.email?.split('@')[0],
        ownerEmail: user?.email,
        ownerAvatar: user?.avatar,
        user,
        membersCount: 1,
        onlineCount: 1,
        tags: newColony.tags,
        emojis: newColony.emojis,
        isPublic,
        visibility: newColony.visibility,
        accessSettings: newColony.accessSettings,
      }),
    });
    if (!res || !res.id) {
      throw new Error('Gagal membuat colony.');
    }
    const stored = loadStoredColonies();
    saveStoredColonies([...stored.filter((h) => h.id !== res.id), res]);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
    recordAudit(res.id, 'COLONY_CREATED', 'Admin', res.name);
    return res;
  },

  async updateColony(
    id: string,
    payload: Partial<Colony>,
  ): Promise<Colony> {
    const res = await inviteRequest<Colony>(`/v1/colony/colonies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res || !res.id) {
      throw new Error('Gagal memperbarui colony.');
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((h) => (h.id === id ? { ...h, ...res } : h)));
    recordAudit(id, 'HUB_UPDATED', 'Admin', payload.name || id, payload);
    return res;
  },

  async deleteColony(id: string): Promise<{ success: boolean; id: string }> {
    await inviteRequest(`/v1/colony/colonies/${id}`, { method: 'DELETE' });
    const stored = loadStoredColonies();
    saveStoredColonies(stored.filter((h) => h.id !== id));
    recordAudit(id, 'HUB_DELETED', 'Admin', id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
      window.dispatchEvent(new Event('anticeil_channels_changed'));
    }
    return { success: true, id };
  },

  async leaveColony(id: string): Promise<{ success: boolean; id: string }> {
    const user = getCurrentAuthUser();
    await inviteRequest(`/v1/colony/colonies/${id}/leave`, {
      method: 'POST',
      body: JSON.stringify({ userId: user?.id }),
    });
    const stored = loadStoredColonies();
    saveStoredColonies(stored.filter((h) => h.id !== id));
    recordAudit(id, 'COLONY_LEFT', 'Member', id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
      window.dispatchEvent(new Event('anticeil_channels_changed'));
      window.dispatchEvent(new CustomEvent('anticeil_switch_colony', { detail: 'anticeil' }));
    }
    return { success: true, id };
  },

  async boostColony(id: string): Promise<{
    success: boolean;
    boostsCount: number;
    boostTier: number;
    remainingBoostSlots?: number;
    expiresAt?: string;
    nextResetAt?: string | null;
  }> {
    const res = await api.request<{
      success: boolean;
      boostsCount: number;
      boostTier: number;
      remainingBoostSlots?: number;
      expiresAt?: string;
      nextResetAt?: string | null;
    }>('POST', `/v1/colony/colonies/${id}/boost`, {});

    if (res && typeof res.boostsCount === 'number') {
      const stored = loadStoredColonies();
      saveStoredColonies(
        stored.map((h) =>
          h.id === id
            ? {
                ...h,
                boostsCount: res.boostsCount,
                boostTier: res.boostTier,
                ...(res.nextResetAt !== undefined ? { nextBoostResetAt: res.nextResetAt } : {}),
              }
            : h,
        ),
      );
      recordAudit(id, 'SERVER_BOOST', 'Admin', `Boost Tier ${res.boostTier}`, {
        boostsCount: res.boostsCount,
        expiresAt: res.expiresAt,
      });
    }
    return res;
  },

  async getBoostStatus(id: string): Promise<{
    hubId: string;
    boostsCount: number;
    boostTier: number;
    nextResetAt: string | null;
    schedule: Array<{
      startedAt: string;
      expiresAt: string;
      billingDayOfMonth: number;
      boostCount: number;
      source: string;
      projectedRemainingAfterThisReset: number;
      projectedTierAfterThisReset: number;
      isolatedRemainingIfExpired: number;
      isolatedTierIfExpired: number;
    }>;
  }> {
    try {
      const res = await api.get<any>(`/v1/colony/colonies/${id}/boosts/status`);
      if (res && typeof res.boostsCount === 'number') {
        return res;
      }
    } catch {}
    const stored = loadStoredColonies().find((h) => h.id === id);
    return {
      hubId: id,
      boostsCount: stored?.boostsCount || 0,
      boostTier: stored?.boostTier || 0,
      nextResetAt: stored?.nextBoostResetAt || null,
      schedule: [],
    };
  },
};
