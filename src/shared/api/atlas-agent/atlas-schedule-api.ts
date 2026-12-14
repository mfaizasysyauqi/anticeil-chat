import { api } from '@/core/network/api';
import type {
  AtlasSchedule,
  AtlasScheduleRun,
  AtlasScheduleUsage,
} from '@/shared/contracts/atlas-agent/index';

export interface AtlasScheduleListResponse {
  schedules: AtlasSchedule[];
  runs: AtlasScheduleRun[];
  usage: AtlasScheduleUsage;
  planId: string;
  planName: string;
  maxPromptChars: number;
  canCreate: boolean;
  schedule?: AtlasSchedule;
}

export interface AtlasScheduleInput {
  title?: string;
  prompt: string;
  intervalMinutes: number;
  modelId?: string;
}

const BASE_PATH = '/v1/users/me/atlas-schedules';

export const atlasScheduleApi = {
  list: () => api.get<AtlasScheduleListResponse>(BASE_PATH),
  create: (input: AtlasScheduleInput) =>
    api.request<AtlasScheduleListResponse>('POST', BASE_PATH, input),
  update: (
    id: string,
    patch: Partial<AtlasScheduleInput> & { status?: 'active' | 'paused' },
  ) => api.request<AtlasScheduleListResponse>('POST', `${BASE_PATH}/${encodeURIComponent(id)}`, patch),
  remove: (id: string) =>
    api.request<AtlasScheduleListResponse>('DELETE', `${BASE_PATH}/${encodeURIComponent(id)}`),
  clearRuns: () =>
    api.request<AtlasScheduleListResponse>('DELETE', `${BASE_PATH}/runs/history`),
};
