import { api } from '@/core/network/api';
import type { AtlasMemory, AtlasMemoryUsage } from '@/shared/contracts/atlas-agent/index';

export interface AtlasMemoryListResponse {
  memories: AtlasMemory[];
  usage: AtlasMemoryUsage;
  planId: string;
  planName: string;
  maxContentChars: number;
  canCreate: boolean;
  memory?: AtlasMemory;
}

const BASE_PATH = '/v1/users/me/atlas-memories';

export const atlasMemoryApi = {
  list: () => api.get<AtlasMemoryListResponse>(BASE_PATH),
  create: (content: string, source: 'manual' | 'auto' = 'manual') =>
    api.request<AtlasMemoryListResponse>('POST', BASE_PATH, { content, source }),
  update: (id: string, patch: { content?: string; pinned?: boolean }) =>
    api.request<AtlasMemoryListResponse>('POST', `${BASE_PATH}/${encodeURIComponent(id)}`, patch),
  remove: (id: string) =>
    api.request<AtlasMemoryListResponse>('DELETE', `${BASE_PATH}/${encodeURIComponent(id)}`),
};
