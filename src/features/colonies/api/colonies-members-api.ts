import type { ColonyMember, ColonyRole } from '@/features/chat/domain/entities/chat-types';
import { membersApi } from '@/features/members/data/datasources/members-api';
import { inviteRequest } from './colonies-api-helpers';

export const coloniesMembersApi = {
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

  getMembers(projectId?: string, colonyId?: string): Promise<ColonyMember[]> {
    return membersApi.getMembers(projectId, colonyId);
  },
};
