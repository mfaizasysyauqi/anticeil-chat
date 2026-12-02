import { getColonyInitials } from '../components/colony-icon';
import { api } from '@/lib/api';
import type { ServerInvitation, ColonyInvitation, ColonyOnboarding, ColonyTemplateSettings, ColonySafetySettings, ColonyAccessSettings, ColonyApplication, ColonyApp } from '@/lib/colony';
import {
  loadStoredChannels,
  loadStoredColonies,
  saveStoredColonies,
  loadStoredMessages,
  loadStoredInvites,
  saveStoredInvites,
  loadStoredBans,
  saveStoredBans,
  loadStoredRoles,
  saveStoredRoles,
  loadStoredAuditLog,
  saveStoredAuditLog,
} from '@/chat/chat-defaults';
import type {
  Colony,
  ColonyAuditEntry,
  ColonyInvite,
  ColonyInvitePreview,
  ColonyBan,
  ColonyCustomRole,
  ColonyStats,
  ColonyInsights,
  ColonyRole,
  ColonyMember,
} from '@/chat/chat-types';
import type { DiscordEmoji, DiscordSticker } from '@/chat/anticeil-media-data';
import { membersApi } from '@/features/members/api/members-api';
import { coloniesInvitesAssetsApi } from './colonies-invites-assets-api';

const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ||
  (typeof window !== 'undefined' ? window.location.origin : '');

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function inviteRequest<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
      : '';
  const hasBody = init.body !== undefined;
  const res = await fetch(`${API_BASE_URL}/api${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.message || data?.error || res.statusText || 'Permintaan gagal';
    throw new ApiRequestError(msg, res.status, data?.code || data?.errorCode || data?.error);
  }
  return data as T;
}

export function extractInviteCode(raw?: string | null): string | null {
  const input = String(raw || '').trim();
  if (!input) return null;
  try {
    if (/^https?:\/\//i.test(input) || input.startsWith('/')) {
      const parsed = new URL(input, 'https://anticeil.com');
      const queryInvite = parsed.searchParams.get('invite');
      if (queryInvite) return queryInvite.trim();
      const parts = parsed.pathname.split('/').filter(Boolean);
      const invIdx = parts.findIndex((p) => p.toLowerCase() === 'invite');
      if (invIdx >= 0 && parts[invIdx + 1]) {
        return decodeURIComponent(parts[invIdx + 1]).trim();
      }
    }
  } catch {}
  if (input.includes('invite=')) {
    return input.split('invite=')[1].split('&')[0].trim() || null;
  }
  if (input.includes('/')) {
    return input.split('/').filter(Boolean).pop()?.trim() || null;
  }
  return input;
}

export function buildInviteUrl(code: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://app.anticeil.com';
  return `${origin}/invite/${encodeURIComponent(code)}`;
}

function getCurrentAuthUser() {
  try {
    const raw =
      typeof window !== 'undefined'
        ? localStorage.getItem('anticeil_current_user') ||
          localStorage.getItem('user') ||
          localStorage.getItem('currentUser')
        : null;
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const coloniesApi = {
  // ── Hubs (Servers) & Invites ──────────────────────────────────────────
  async getColonies(userId?: string): Promise<Colony[]> {
    try {
      const user = getCurrentAuthUser();
      const currentUserId = (userId && userId !== 'undefined' && userId !== 'null')
        ? userId
        : (user?.id && user.id !== 'undefined' && user.id !== 'null' ? user.id : undefined);
      const params = new URLSearchParams();
      if (currentUserId) params.set('userId', currentUserId);
      if (user?.email) params.set('email', user.email);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await api.get<Colony[]>(`/v1/colony/colonies${qs}`);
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
      color: payload.color || 'bg-indigo-600',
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

    try {
      const res = await api.post<Colony>('/v1/colony/colonies', {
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
      });
      if (res && res.id) {
        const stored = loadStoredColonies();
        const updated = [...stored.filter((h) => h.id !== res.id), res];
        saveStoredColonies(updated);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('anticeil_colonies_changed'));
        }
        this.recordAudit(res.id, 'COLONY_CREATED', 'Admin', res.name);
        return res;
      }
    } catch {}

    const stored = loadStoredColonies();
    const updated = [...stored.filter((h) => h.id !== newId), newColony];
    saveStoredColonies(updated);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
    this.recordAudit(newId, 'COLONY_CREATED', 'Admin', newColony.name);
    return newColony;
  },

  async updateColony(
    id: string,
    payload: Partial<Colony>,
  ): Promise<Colony> {
    try {
      const res = await inviteRequest<Colony>(`/v1/colony/colonies/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (res && res.id) {
        const stored = loadStoredColonies();
        saveStoredColonies(stored.map((h) => (h.id === id ? { ...h, ...res } : h)));
        this.recordAudit(id, 'HUB_UPDATED', 'Admin', payload.name || id, payload);
        return res;
      }
    } catch (err) {
      if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
        throw err;
      }
    }

    const stored = loadStoredColonies();
    let target = stored.find((h) => h.id === id);
    if (target) {
      target = { ...target, ...payload };
      saveStoredColonies(stored.map((h) => (h.id === id ? target! : h)));
      this.recordAudit(id, 'HUB_UPDATED', 'Admin', payload.name || id, payload);
      return target;
    }
    const fallback: Colony = {
      id,
      name: payload.name || 'Colony',
      description: payload.description || '',
      initials: (payload.name || 'SV').slice(0, 2).toUpperCase(),
      iconType: 'initials',
      role: 'owner',
      ...payload,
    };
    saveStoredColonies([...stored, fallback]);
    return fallback;
  },

  async deleteColony(id: string): Promise<{ success: boolean; id: string }> {
    try {
      await api.delete(`/v1/colony/colonies/${id}`);
    } catch (err) {
      console.warn('Failed to delete colony on colony', err);
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.filter((h) => h.id !== id));
    this.recordAudit(id, 'HUB_DELETED', 'Admin', id);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
      window.dispatchEvent(new Event('anticeil_channels_changed'));
    }
    return { success: true, id };
  },

  async leaveColony(id: string): Promise<{ success: boolean; id: string }> {
    try {
      const user = getCurrentAuthUser();
      await api.post(`/v1/colony/colonies/${id}/leave`, { userId: user?.id });
    } catch (err) {
      console.warn('Failed to leave colony on colony', err);
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.filter((h) => h.id !== id));
    this.recordAudit(id, 'COLONY_LEFT', 'Member', id);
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
      this.recordAudit(id, 'SERVER_BOOST', 'Admin', `Boost Tier ${res.boostTier}`, {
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

  // ── Member Actions: Role & Kick ──────────────────────────────────────
  async updateMemberRole(
    colonyId: string,
    userId: string,
    role: ColonyRole,
  ): Promise<{ success: boolean; userId: string; role: ColonyRole }> {
    try {
      await api.put(`/v1/colony/colonies/${colonyId}/members/${userId}/role`, { role });
    } catch {}
    this.recordAudit(colonyId, 'MEMBER_ROLE_CHANGE', 'Admin', userId, { newRole: role });
    return { success: true, userId, role };
  },

  async kickMember(colonyId: string, userId: string): Promise<{ success: boolean; userId: string }> {
    try {
      await api.delete(`/v1/colony/colonies/${colonyId}/members/${userId}`);
    } catch {}
    this.recordAudit(colonyId, 'MEMBER_KICK', 'Admin', userId);
    return { success: true, userId };
  },

  // ── Roles Management ──────────────────────────────────────────────────
  async getRoles(colonyId: string): Promise<ColonyCustomRole[]> {
    try {
      const res = await api.get<ColonyCustomRole[]>(`/v1/colony/colonies/${colonyId}/roles`);
      if (Array.isArray(res) && res.length > 0) {
        saveStoredRoles(colonyId, res);
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    if (stored.length > 0) return stored;
    return [];
  },

  async createRole(colonyId: string, payload: { name: string; color: string; permissions?: string[] }): Promise<ColonyCustomRole> {
    const newRole: ColonyCustomRole = {
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId,
      name: payload.name,
      color: payload.color || '#6366f1',
      permissions: payload.permissions || ['SEND_MESSAGES'],
    };
    try {
      const res = await api.post<ColonyCustomRole>(`/v1/colony/colonies/${colonyId}/roles`, newRole);
      if (res && res.id) {
        const stored = loadStoredRoles(colonyId);
        saveStoredRoles(colonyId, [...stored, res]);
        this.recordAudit(colonyId, 'ROLE_CREATED', 'Admin', res.name, { color: res.color });
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    const updated = [...stored, newRole];
    saveStoredRoles(colonyId, updated);
    this.recordAudit(colonyId, 'ROLE_CREATED', 'Admin', newRole.name, { color: newRole.color });
    return newRole;
  },

  async updateRole(
    colonyId: string,
    roleId: string,
    payload: { name?: string; color?: string; permissions?: string[]; position?: number },
  ): Promise<ColonyCustomRole> {
    try {
      const res = await api.put<ColonyCustomRole>(`/v1/colony/colonies/${colonyId}/roles/${roleId}`, payload);
      if (res && res.id) {
        const stored = loadStoredRoles(colonyId);
        const updated = stored.map((r) => (r.id === roleId ? { ...r, ...res } : r));
        saveStoredRoles(colonyId, updated);
        this.recordAudit(colonyId, 'ROLE_UPDATED', 'Admin', res.name, { color: res.color });
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    let updatedRole: ColonyCustomRole | null = null;
    const updated = stored.map((r) => {
      if (r.id === roleId) {
        updatedRole = {
          ...r,
          name: payload.name !== undefined ? payload.name : r.name,
          color: payload.color !== undefined ? payload.color : r.color,
          permissions: payload.permissions !== undefined ? payload.permissions : r.permissions,
          position: payload.position !== undefined ? payload.position : r.position,
        };
        return updatedRole;
      }
      return r;
    });
    if (!updatedRole) {
      updatedRole = {
        id: roleId,
        colonyId,
        name: payload.name || 'Role',
        color: payload.color || '#6366f1',
        permissions: payload.permissions || ['SEND_MESSAGES'],
        position: payload.position || 0,
      };
      updated.push(updatedRole);
    }
    saveStoredRoles(colonyId, updated);
    this.recordAudit(colonyId, 'ROLE_UPDATED', 'Admin', updatedRole.name, { color: updatedRole.color });
    return updatedRole;
  },

  async deleteRole(colonyId: string, roleId: string): Promise<{ success: boolean; id: string }> {
    try {
      await api.delete(`/v1/colony/colonies/${colonyId}/roles/${roleId}`);
    } catch {}
    const stored = loadStoredRoles(colonyId);
    saveStoredRoles(colonyId, stored.filter((r) => r.id !== roleId));
    this.recordAudit(colonyId, 'ROLE_DELETED', 'Admin', roleId);
    return { success: true, id: roleId };
  },

  // ── Invites Management ────────────────────────────────────────────────
  async getInvites(colonyId: string): Promise<ColonyInvite[]> {
    try {
      const res = await inviteRequest<ColonyInvite[]>(`/v1/colony/colonies/${colonyId}/invites`);
      if (Array.isArray(res)) {
        const clean = res.filter(
          (inv) => inv && !['ANTICEIL', 'KNNNLJFFM'].includes(String(inv.code || '').toUpperCase()),
        );
        saveStoredInvites(colonyId, clean);
        return clean;
      }
    } catch {}
    return loadStoredInvites(colonyId).filter(
      (inv: any) => inv && !['ANTICEIL', 'KNNNLJFFM'].includes(String(inv.code || '').toUpperCase()),
    );
  },

  async createInvite(
    colonyId: string,
    payload: { maxUses?: number; expiresAt?: string | null; channelId?: string | null },
  ): Promise<ColonyInvite> {
    const res = await inviteRequest<ColonyInvite>(`/v1/colony/colonies/${colonyId}/invites`, {
      method: 'POST',
      body: JSON.stringify({
        maxUses: payload.maxUses || 0,
        expiresAt: payload.expiresAt || null,
        channelId: payload.channelId || null,
      }),
    });
    const stored = loadStoredInvites(colonyId).filter(
      (i: any) => i.id !== res.id && i.code !== res.code,
    );
    saveStoredInvites(colonyId, [res, ...stored]);
    this.recordAudit(colonyId, 'INVITE_CREATE', res.inviterName || 'Admin', res.code);
    return res;
  },

  async revokeInvite(colonyId: string, inviteId: string): Promise<{ success: boolean; id: string }> {
    await inviteRequest(`/v1/colony/colonies/${colonyId}/invites/${encodeURIComponent(inviteId)}`, {
      method: 'DELETE',
    });
    const stored = loadStoredInvites(colonyId);
    saveStoredInvites(
      colonyId,
      stored.filter((i: any) => i.id !== inviteId && i.code !== inviteId),
    );
    this.recordAudit(colonyId, 'INVITE_REVOKE', 'Admin', inviteId);
    return { success: true, id: inviteId };
  },

  async deleteInvite(colonyId: string, inviteId: string): Promise<{ success: boolean; id: string }> {
    return this.revokeInvite(colonyId, inviteId);
  },

  async regeneratePrimaryInvite(colonyId: string): Promise<{ success: boolean; inviteCode: string }> {
    const res = await inviteRequest<{ success: boolean; inviteCode: string }>(
      `/v1/colony/colonies/${colonyId}/invites/primary/regenerate`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    if (res?.inviteCode) {
      const stored = loadStoredColonies();
      saveStoredColonies(
        stored.map((c) => (c.id === colonyId ? { ...c, inviteCode: res.inviteCode } : c)),
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
    }
    return res;
  },

  async getPauseInvites(colonyId: string): Promise<{
    isPaused: boolean;
    pauseDuration: string;
    pauseDMs: boolean;
    pausedUntil?: string | null;
  }> {
    try {
      return await inviteRequest(`/v1/colony/colonies/${colonyId}/pause-invites`);
    } catch {
      return { isPaused: false, pauseDuration: 'indefinite', pauseDMs: false, pausedUntil: null };
    }
  },

  async setPauseInvites(
    colonyId: string,
    payload: { isPaused: boolean; pauseDuration?: string; pauseDMs?: boolean },
  ): Promise<{ isPaused: boolean; pauseDuration: string; pauseDMs: boolean; pausedUntil?: string | null }> {
    return inviteRequest(`/v1/colony/colonies/${colonyId}/pause-invites`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // ── Bans Management ───────────────────────────────────────────────────
  async getBans(colonyId: string): Promise<ColonyBan[]> {
    try {
      const res = await api.get<ColonyBan[]>(`/v1/colony/colonies/${colonyId}/bans`);
      if (Array.isArray(res)) {
        saveStoredBans(colonyId, res);
        return res;
      }
    } catch {}
    return loadStoredBans(colonyId);
  },

  async banUser(
    colonyId: string,
    payload: { userId: string; userName: string; userEmail?: string; reason: string },
  ): Promise<ColonyBan> {
    const newBan: ColonyBan = {
      id: `ban_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId,
      userId: payload.userId,
      userName: payload.userName,
      userEmail: payload.userEmail,
      reason: payload.reason || 'Melanggar aturan komunitas',
      bannedByName: 'Admin',
      createdAt: new Date().toISOString(),
    };
    try {
      const res = await api.post<ColonyBan>(`/v1/colony/colonies/${colonyId}/bans`, newBan);
      if (res && res.id) {
        const stored = loadStoredBans(colonyId);
        saveStoredBans(colonyId, [res, ...stored.filter((b) => b.userId !== payload.userId)]);
        this.recordAudit(colonyId, 'MEMBER_BAN', 'Admin', payload.userName, { reason: payload.reason });
        return res;
      }
    } catch {}
    const stored = loadStoredBans(colonyId);
    saveStoredBans(colonyId, [newBan, ...stored.filter((b) => b.userId !== payload.userId)]);
    this.recordAudit(colonyId, 'MEMBER_BAN', 'Admin', payload.userName, { reason: payload.reason });
    return newBan;
  },

  async unbanUser(colonyId: string, userId: string): Promise<{ success: boolean; userId: string }> {
    try {
      await api.delete(`/v1/colony/colonies/${colonyId}/bans/${userId}`);
    } catch {}
    const stored = loadStoredBans(colonyId);
    saveStoredBans(colonyId, stored.filter((b) => b.userId !== userId && b.id !== userId));
    this.recordAudit(colonyId, 'MEMBER_UNBAN', 'Admin', userId);
    return { success: true, userId };
  },

  // ── Audit Log ─────────────────────────────────────────────────────────
  async getAuditLog(colonyId: string): Promise<ColonyAuditEntry[]> {
    try {
      const res = await api.get<ColonyAuditEntry[]>(`/v1/colony/colonies/${colonyId}/audit-log`);
      if (Array.isArray(res) && res.length > 0) {
        saveStoredAuditLog(colonyId, res);
        return res;
      }
    } catch {}
    const stored = loadStoredAuditLog(colonyId);
    if (stored.length > 0) return stored;
    return [];
  },

  recordAudit(
    colonyId: string,
    action: string,
    actorName: string,
    targetName: string = '',
    details?: any,
  ): void {
    const entry: ColonyAuditEntry = {
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId,
      action,
      actorName: actorName || 'Admin',
      targetName,
      details,
      createdAt: new Date().toISOString(),
    };
    const stored = loadStoredAuditLog(colonyId);
    const updated = [entry, ...stored].slice(0, 100);
    saveStoredAuditLog(colonyId, updated);
  },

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
        message: err?.message || 'Kode undangan tidak ditemukan atau sudah dicabut.',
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

  async joinHub(inviteCode: string, targetColonyId?: string): Promise<Colony> {
    const normalizedCode = extractInviteCode(inviteCode) || inviteCode.trim();
    const user = getCurrentAuthUser();
    const res = await inviteRequest<{ success: boolean; colony: Colony }>('/v1/colony/colonies/join', {
      method: 'POST',
      body: JSON.stringify({
        ...(targetColonyId ? { colonyId: targetColonyId } : {}),
        inviteCode: normalizedCode,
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
      this.recordAudit(colonyId, 'TEMPLATE_SYNC', 'Admin', payload.name, payload);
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
    this.recordAudit(colonyId, 'TEMPLATE_DELETE', 'Admin', colonyId);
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
      name: payload?.name || 'Colony dari Template',
      description: 'Dibuat dari template colony komunitas',
      iconType: 'initials',
      initials: (payload?.name || 'SV').slice(0, 2).toUpperCase(),
      role: 'owner',
      color: 'bg-emerald-600',
    };
    const stored = loadStoredColonies();
    saveStoredColonies([...stored, newColony]);
    return newColony;
  },

  async inviteMemberByUsername(
    colonyId: string,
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
    this.recordAudit(id, 'ONBOARDING_UPDATED', 'Admin', id, onboarding);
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
    try {
      const res = await api.put<ColonySafetySettings>(`/v1/colonies/${colonyId}/safety`, payload);
      if (res) {
        const stored = loadStoredColonies();
        saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, safetySettings: res } : c));
        return res;
      }
    } catch {
      try {
        const res2 = await api.put<ColonySafetySettings>(`/v1/colony/colonies/${colonyId}/safety`, payload);
        if (res2) {
          const stored = loadStoredColonies();
          saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, safetySettings: res2 } : c));
          return res2;
        }
      } catch {}
    }
    const stored = loadStoredColonies();
    saveStoredColonies(stored.map((c) => c.id === colonyId ? { ...c, safetySettings: payload } : c));
    return payload;
  },

  async getColonySafetyIncidents(colonyId: string): Promise<ColonyAuditEntry[]> {
    try {
      const res = await api.get<ColonyAuditEntry[]>(`/v1/colonies/${colonyId}/safety/incidents`);
      if (Array.isArray(res)) return res;
    } catch {
      try {
        const res2 = await api.get<ColonyAuditEntry[]>(`/v1/colony/colonies/${colonyId}/safety/incidents`);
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
    return colony?.serverTag?.name ? colony.serverTag : { name: 'ATLA', badge: 'sword', color: '#14b8a6' };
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

  getMembers(projectId?: string, colonyId?: string): Promise<ColonyMember[]> {
    return membersApi.getMembers(projectId, colonyId);
  },

  async resetAllColonies(): Promise<{ success: boolean; memoryKeysRemoved?: number; dbRowsRemoved?: number }> {
    const res = await api.post<{ success: boolean; memoryKeysRemoved?: number; dbRowsRemoved?: number }>(
      '/v1/colony/colonies/reset-all',
      {},
    );
    let deletedCount = res?.memoryKeysRemoved ?? 0;

    // Fallback: if backend hasn't deployed /reset-all yet (404), delete each colony via existing DELETE /v1/colony/colonies/:id
    if (!res?.success) {
      const [allColonies, discoverColonies] = await Promise.all([
        api.get<Colony[]>(`/v1/colony/colonies?all=true&_t=${Date.now()}`),
        api.get<Colony[]>(`/v1/colony/colonies/discover?_t=${Date.now()}`),
      ]);
      const combined = new Map<string, Colony>();
      for (const list of [allColonies, discoverColonies]) {
        if (Array.isArray(list)) {
          for (const c of list) {
            if (c?.id && c.id !== 'anticeil' && c.id !== 'direct-messages') {
              combined.set(c.id, c);
            }
          }
        }
      }
      const targets = Array.from(combined.values());
      const apiBase =
        (import.meta.env.VITE_API_URL as string | undefined) ||
        (typeof window !== 'undefined' ? window.location.origin : '');

      for (const c of targets) {
        const qs = c.ownerId ? `?userId=${encodeURIComponent(c.ownerId)}` : '';
        const delRes = await fetch(
          `${apiBase}/api/v1/colony/colonies/${encodeURIComponent(c.id)}${qs}`,
          { method: 'DELETE' },
        );
        if (delRes.ok) {
          deletedCount += 1;
        }
      }
    }

    if (typeof window !== 'undefined') {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          (k.startsWith('anticeil_colony_') ||
            k.startsWith('anticeil_hub') ||
            k === 'anticeil_active_colony_id' ||
            k === 'anticeil_active_channel_id')
        ) {
          if (k !== 'anticeil_colony_dm_channels_v3') {
            keysToRemove.push(k);
          }
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      window.dispatchEvent(new Event('anticeil_colonies_changed'));
    }
    return {
      success: true,
      memoryKeysRemoved: deletedCount,
      dbRowsRemoved: res?.dbRowsRemoved ?? deletedCount,
    };
  },

  boostHub(id: string) { return this.boostColony(id); },
  createHub(payload: any) { return this.createColony(payload); },
  deleteHub(id: string) { return this.deleteColony(id); },
  leaveHub(id: string) { return this.leaveColony(id); },
};

export const colonyApi = coloniesApi;


