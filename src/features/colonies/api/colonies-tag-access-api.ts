import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import type { ColonyAccessSettings } from '@/features/colonies/domain/entities/colony';
import { loadStoredColonies, saveStoredColonies } from '@/features/chat/data/chat-defaults';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

export const coloniesTagAccessApi = {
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
};
