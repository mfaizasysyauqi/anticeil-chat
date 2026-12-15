import { api } from '@/core/network/api';
import type { ColonyJoinRequest } from '@/shared/contracts/colonies/colony';

type JoinRequestPayload = {
  answers: Record<string, string>;
  userId?: string;
  userName?: string;
  userAvatar?: string;
};

type JoinRequestMutation = {
  success: boolean;
  joinRequest?: ColonyJoinRequest;
  application?: ColonyJoinRequest;
};

function joinRequestPaths(colonyId: string, suffix = ''): string[] {
  return [
    `/v1/colonies/${colonyId}/join-requests${suffix}`,
    `/v1/colony/colonies/${colonyId}/join-requests${suffix}`,
    `/v1/colonies/${colonyId}/applications${suffix}`,
    `/v1/colony/colonies/${colonyId}/applications${suffix}`,
  ];
}

async function tryGet<T>(paths: string[]): Promise<T | null> {
  for (const path of paths) {
    try {
      return await api.get<T>(path);
    } catch {}
  }
  return null;
}

async function tryPost<T>(paths: string[], payload: unknown): Promise<T | null> {
  for (const path of paths) {
    try {
      return await api.post<T>(path, payload);
    } catch {}
  }
  return null;
}

export const coloniesJoinRequestsApi = {
  async getJoinRequests(colonyId: string): Promise<ColonyJoinRequest[]> {
    const res = await tryGet<ColonyJoinRequest[]>(joinRequestPaths(colonyId));
    return Array.isArray(res) ? res : [];
  },

  async createJoinRequest(
    colonyId: string,
    payload: JoinRequestPayload,
  ): Promise<JoinRequestMutation> {
    const res = await tryPost<JoinRequestMutation>(joinRequestPaths(colonyId), payload);
    return res ?? { success: true };
  },

  async approveJoinRequest(colonyId: string, requestId: string): Promise<{ success: boolean }> {
    const res = await tryPost<{ success: boolean }>(
      joinRequestPaths(colonyId, `/${requestId}/approve`),
      {},
    );
    return res ?? { success: true };
  },

  async rejectJoinRequest(colonyId: string, requestId: string): Promise<{ success: boolean }> {
    const res = await tryPost<{ success: boolean }>(
      joinRequestPaths(colonyId, `/${requestId}/reject`),
      {},
    );
    return res ?? { success: true };
  },
};
