import { api } from '@/core/network/api';
import type {
  ActiveTeenRestrictions,
  FamilyActivitySummary,
  FamilySafeguardsConfig,
  FamilyScreenTimeConfig,
  FamilySpendingCapConfig,
  FamilyStateResponse,
  FamilyWeeklyDigestResponse,
} from '@/shared/api/user-settings/security-api-types';

let bootstrapFamilyState: FamilyStateResponse | null = null;

export function applyBootstrapFamilyState(state: FamilyStateResponse | null): void {
  if (state && typeof state === 'object') bootstrapFamilyState = state;
}

function normalizeFamilyState(res: FamilyStateResponse): FamilyStateResponse {
  const connections = Array.isArray(res.connections) ? res.connections : [];

  try {
    localStorage.setItem('anticeil_family_connections', JSON.stringify(connections));
    localStorage.setItem('anticeil_family_tab_enabled', String(res.familyTabEnabled));
    localStorage.setItem('anticeil_family_emails_enabled', String(res.familyEmailsEnabled));
  } catch {}

  return {
    ...res,
    connections,
    teens: Array.isArray(res.teens) ? res.teens : connections.filter((c) => c.role === 'teen'),
    guardians: Array.isArray(res.guardians)
      ? res.guardians
      : connections.filter((c) => c.role === 'guardian'),
    pendingIncoming: Array.isArray(res.pendingIncoming) ? res.pendingIncoming : [],
    pendingOutgoing: Array.isArray(res.pendingOutgoing) ? res.pendingOutgoing : [],
  };
}

export const familyApiMethods = {
  getFamilyState: async (): Promise<FamilyStateResponse> => {
    if (bootstrapFamilyState) {
      const primed = bootstrapFamilyState;
      bootstrapFamilyState = null;
      return normalizeFamilyState(primed);
    }

    try {
      const res = await api.request<FamilyStateResponse>('GET', '/v1/users/me/family');
      if (res && Array.isArray(res.connections)) {
        return normalizeFamilyState(res);
      }
    } catch {}
    return {
      connections: [],
      teens: [],
      guardians: [],
      pendingIncoming: [],
      pendingOutgoing: [],
      familyTabEnabled: true,
      familyEmailsEnabled: true,
      myInviteCode: '',
    };
  },

  regenerateFamilyInviteCode: async (): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>('POST', '/v1/users/me/family/invite-code/regenerate', {});
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  connectFamilyMember: async (payload: {
    username?: string;
    inviteCode?: string;
    role?: 'teen' | 'guardian';
  }): Promise<FamilyStateResponse & { autoAccepted?: boolean }> => {
    const res = await api.request<FamilyStateResponse & { autoAccepted?: boolean }>(
      'POST',
      '/v1/users/me/family/connect',
      payload,
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  respondFamilyRequest: async (
    linkId: string,
    action: 'accept' | 'decline' | 'cancel',
  ): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'POST',
      `/v1/users/me/family/requests/${encodeURIComponent(linkId)}/respond`,
      { action },
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  updateFamilySettings: async (payload: {
    familyTabEnabled?: boolean;
    familyEmailsEnabled?: boolean;
  }): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>('PUT', '/v1/users/me/family/settings', payload);
    if (res) {
      try {
        localStorage.setItem('anticeil_family_tab_enabled', String(res.familyTabEnabled));
        localStorage.setItem('anticeil_family_emails_enabled', String(res.familyEmailsEnabled));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  disconnectFamilyMember: async (connectionId: string): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'DELETE',
      `/v1/users/me/family/connections/${encodeURIComponent(connectionId)}`,
    );
    if (res && Array.isArray(res.connections)) {
      try {
        localStorage.setItem('anticeil_family_connections', JSON.stringify(res.connections));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  getFamilyMemberActivity: async (memberId: string = 'me', days: number = 7): Promise<FamilyActivitySummary> => {
    return api.request<FamilyActivitySummary>(
      'GET',
      `/v1/users/me/family/activity/${encodeURIComponent(memberId)}?days=${days}`,
    );
  },

  updateTeenControls: async (
    teenId: string,
    payload: {
      screenTime?: Partial<FamilyScreenTimeConfig>;
      spendingCap?: Partial<FamilySpendingCapConfig>;
      safeguards?: Partial<FamilySafeguardsConfig>;
    },
  ): Promise<FamilyStateResponse> => {
    const res = await api.request<FamilyStateResponse>(
      'PUT',
      `/v1/users/me/family/controls/${encodeURIComponent(teenId)}`,
      payload,
    );
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  pingScreenTime: async (minutes: number = 1): Promise<{ success: boolean; activeRestrictions: ActiveTeenRestrictions }> => {
    return api.request<{ success: boolean; activeRestrictions: ActiveTeenRestrictions }>(
      'POST',
      '/v1/users/me/family/screen-time/ping',
      { minutes },
    );
  },

  createSharedSafetyReport: async (payload: {
    category: string;
    targetSummary: string;
    reason: string;
    shareWithGuardian: boolean;
  }) => {
    const res = await api.request<{ success: boolean; report: any }>(
      'POST',
      '/v1/users/me/family/reports',
      payload,
    );
    window.dispatchEvent(new CustomEvent('anticeil_family_updated'));
    return res;
  },

  sendWeeklyFamilyDigest: async (): Promise<FamilyWeeklyDigestResponse> => {
    return api.request<FamilyWeeklyDigestResponse>('POST', '/v1/users/me/family/digest/send', {});
  },
};
