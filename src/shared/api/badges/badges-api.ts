import { api } from '@/core/network/api';
import { eventBus } from '@/core/events/eventBus';
import type { OpenBadgesModalDetail, UserBadgesSummary } from '@/shared/contracts/badges/index';

export const BADGES_UPDATED_EVENT = 'anticeil_badges_updated';
export const OPEN_BADGES_MODAL_EVENT = 'anticeil_open_badges_modal';

export function emitBadgesUpdated(summary?: UserBadgesSummary | null): void {
  eventBus.emit('badges:updated', { userId: summary?.userId });
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(BADGES_UPDATED_EVENT, { detail: summary || null }));
}

export function openBadgesModal(detail: OpenBadgesModalDetail = {}): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_BADGES_MODAL_EVENT, { detail }));
}

const cacheByUserId = new Map<string, UserBadgesSummary>();

export const badgesApi = {
  getCached(userId?: string): UserBadgesSummary | null {
    if (!userId) return null;
    return cacheByUserId.get(userId) || null;
  },

  async getMyBadges(): Promise<UserBadgesSummary | null> {
    try {
      const data = await api.get<UserBadgesSummary>('/v1/users/me/badges');
      if (data?.userId) {
        cacheByUserId.set(data.userId, data);
        cacheByUserId.set('me', data);
      }
      return data || null;
    } catch {
      return null;
    }
  },

  async getUserBadges(userId: string): Promise<UserBadgesSummary | null> {
    if (!userId) return null;
    try {
      const data = await api.get<UserBadgesSummary>(
        `/v1/users/${encodeURIComponent(userId)}/badges`,
      );
      if (data?.userId) {
        cacheByUserId.set(data.userId, data);
        cacheByUserId.set(userId, data);
      }
      return data || null;
    } catch {
      return null;
    }
  },

  async updatePreferences(prefs: {
    hiddenBadges: string[];
    badgeOrder: string[];
  }): Promise<UserBadgesSummary | null> {
    const res = await api.request<UserBadgesSummary & { success?: boolean }>(
      'PUT',
      '/v1/users/me/badges/preferences',
      prefs,
    );
    if (res?.userId) {
      cacheByUserId.set(res.userId, res);
      cacheByUserId.set('me', res);
      emitBadgesUpdated(res);
    } else {
      emitBadgesUpdated();
    }
    return res || null;
  },

  async markSeen(badgeKeys: string[]): Promise<UserBadgesSummary | null> {
    if (!badgeKeys.length) return null;
    try {
      const res = await api.request<UserBadgesSummary & { success?: boolean }>(
        'POST',
        '/v1/users/me/badges/seen',
        { badgeIds: badgeKeys },
      );
      if (res?.userId) {
        cacheByUserId.set(res.userId, res);
        cacheByUserId.set('me', res);
        emitBadgesUpdated(res);
      }
      return res || null;
    } catch {
      return null;
    }
  },

  async sendTelemetry(payload: {
    kind: 'game' | 'stream';
    deltaSeconds?: number;
    gameName?: string;
    appId?: string;
  }): Promise<UserBadgesSummary | null> {
    try {
      const res = await api.request<UserBadgesSummary & { success?: boolean }>(
        'POST',
        '/v1/users/me/badges/telemetry',
        payload,
      );
      if (res?.userId) {
        cacheByUserId.set(res.userId, res);
        cacheByUserId.set('me', res);
        emitBadgesUpdated(res);
      }
      return res || null;
    } catch {
      return null;
    }
  },
};
