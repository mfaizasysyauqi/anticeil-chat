import { api } from '@/core/network/api';
import type { AssignmentItem } from '@/shared/contracts/assignments/assignment';

export const assignmentsDatasource = {
  getAssignments: async (channelId?: string, colonyId?: string): Promise<AssignmentItem[]> => {
    try {
      const params = new URLSearchParams();
      if (channelId) params.append('channelId', channelId);
      if (colonyId) params.append('hubId', colonyId);
      const queryString = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get<AssignmentItem[]>(`/v1/community/assignments${queryString}`);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  createAssignment: async (data: Partial<AssignmentItem>): Promise<AssignmentItem> => {
    return api.post('/v1/community/assignments', data);
  },

  updateAssignment: async (
    id: string,
    data: {
      title?: string;
      description?: string;
      columnId?: string;
      priority?: string;
      dueDate?: string;
      completedAt?: string | null;
      isCompleted?: boolean;
    },
  ): Promise<{ success: boolean; id: string }> => {
    return api.put(`/v1/community/assignments/${id}`, data);
  },

  deleteAssignment: async (id: string): Promise<{ success: boolean; id: string }> => {
    return api.delete(`/v1/community/assignments/${id}`);
  },
};
