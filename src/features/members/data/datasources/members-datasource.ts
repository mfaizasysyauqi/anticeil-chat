import { api } from '@/core/network/api';

export const membersDatasource = {
  getColonyMembers: (colonyId: string) =>
    api.get<any>(`/v1/colony/colonies/${encodeURIComponent(colonyId)}/members`),
  getCommunityMembers: () => api.get<any>('/v1/colony/members'),
  getUsers: () => api.get<any>('/v1/users', { params: { limit: 100 } }),
};
