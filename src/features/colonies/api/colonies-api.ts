import { getColonyInitials } from '../components/colony-icon';
import { api } from '@/lib/api';
import { translate as t } from '@/core/i18n';
import { resolveCssVarHex } from '@/lib/color-utils';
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
  data?: any;
  constructor(message: string, status: number, code?: string, data?: any) {
    super(message);
    this.status = status;
    this.code = code;
    this.data = data;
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
    throw new ApiRequestError(msg, res.status, data?.code || data?.errorCode || data?.error, data);
  }
  return data as T;
}

const RESERVED_ROUTE_INVITE_SLUGS = new Set([
  'ai',
  'ai-center',
  'command-center',
  'applications',
  'applications&activities',
  'apps',
  'app-directory',
  'shop',
  'store',
  'quests',
  'quest',
  'friends',
  'message-requests',
  'notifications',
  'calendar',
  'assignments',
  'calls',
  'colonies',
  'messages',
  'channels',
  'invite',
]);

export function extractInviteCode(raw?: string | null): string | null {
  const input = String(raw || '').trim();
  if (!input) return null;
  if (/^https?:\/\//i.test(input) || input.startsWith('/')) {
    try {
      const parsed = new URL(input, 'https://anticeil.com');
      const queryInvite = parsed.searchParams.get('invite');
      if (queryInvite) return queryInvite.trim() || null;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const invIdx = parts.findIndex((p) => p.toLowerCase() === 'invite');
      if (invIdx >= 0 && parts[invIdx + 1]) {
        return decodeURIComponent(parts[invIdx + 1]).trim() || null;
      }
      return null;
    } catch {
      return null;
    }
  }
  if (input.includes('invite=')) {
    return input.split('invite=')[1].split('&')[0].trim() || null;
  }
  if (input.includes('/')) {
    return input.split('/').filter(Boolean).pop()?.trim() || null;
  }
  return input;
}

export function getSafeStoredPendingInvite(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem('anticeil_pending_invite');
    if (!raw) return null;
    const code = raw.trim();
    if (
      !code ||
      RESERVED_ROUTE_INVITE_SLUGS.has(code.toLowerCase()) ||
      code.includes('.') ||
      code.includes('/')
    ) {
      sessionStorage.removeItem('anticeil_pending_invite');
      sessionStorage.removeItem('anticeil_auto_join_invite');
      return null;
    }
    return code;
  } catch {
    return null;
  }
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
    return inviteRequest(`/v1/colony/colonies/${colonyId}/members/${userId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    });
  },

  async kickMember(colonyId: string, userId: string): Promise<{ success: boolean; userId: string }> {
    return inviteRequest(`/v1/colony/colonies/${colonyId}/members/${userId}`, {
      method: 'DELETE',
    });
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

  async createRole(
    colonyId: string,
    payload: {
      name: string;
      color: string;
      permissions?: string[];
      icon?: string | null;
      style?: string;
      hoist?: boolean;
      mentionable?: boolean;
      requirements?: any[];
    },
  ): Promise<ColonyCustomRole> {
    const newRole: ColonyCustomRole = {
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId,
      name: payload.name,
      color: payload.color || resolveCssVarHex('--accent-indigo', '#6366f1'),
      permissions: payload.permissions || ['SEND_MESSAGES'],
      icon: payload.icon ?? null,
      style: payload.style || 'solid',
      hoist: Boolean(payload.hoist),
      mentionable: Boolean(payload.mentionable),
      requirements: payload.requirements || [],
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
    payload: {
      name?: string;
      color?: string;
      permissions?: string[];
      position?: number;
      icon?: string | null;
      style?: string;
      hoist?: boolean;
      mentionable?: boolean;
      requirements?: any[];
    },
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
          icon: payload.icon !== undefined ? payload.icon : r.icon,
          style: payload.style !== undefined ? payload.style : r.style,
          hoist: payload.hoist !== undefined ? payload.hoist : r.hoist,
          mentionable: payload.mentionable !== undefined ? payload.mentionable : r.mentionable,
          requirements: payload.requirements !== undefined ? payload.requirements : r.requirements,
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
        color: payload.color || resolveCssVarHex('--accent-indigo', '#6366f1'),
        permissions: payload.permissions || ['SEND_MESSAGES'],
        position: payload.position || 0,
        icon: payload.icon ?? null,
        style: payload.style || 'solid',
        hoist: Boolean(payload.hoist),
        mentionable: Boolean(payload.mentionable),
        requirements: payload.requirements || [],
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


