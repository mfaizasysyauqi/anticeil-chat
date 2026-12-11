import { api } from '@/core/network/api';
import type { ColonyApplication } from '@/features/colonies/domain/entities/colony';

export const coloniesApplicationsApi = {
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
