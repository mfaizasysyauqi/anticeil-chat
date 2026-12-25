import { api } from '@/core/network/api';

export interface StudioStepDefinition {
  id: string;
  kind: string;
  dependsOn?: string[];
  params?: Record<string, unknown>;
}

export interface StudioTemplate {
  id: string;
  name: string;
  description?: string | null;
  category?: string;
  visibility?: string;
  current_version: number;
  definition: { name?: string; steps: StudioStepDefinition[] };
  created?: string;
}

export interface StudioStepLog {
  level: string;
  message: string;
  created: string;
}

export interface StudioStepRun {
  id: string;
  step_id: string;
  kind: string;
  status: string;
  attempt: number;
  max_attempts: number;
  output?: any;
  error?: string | null;
  started?: string | null;
  logs?: StudioStepLog[];
}

export interface StudioRun {
  id: string;
  template_id: string;
  status: string;
  input?: Record<string, unknown>;
  steps: StudioStepRun[];
}

export interface StudioUpload {
  path: string;
  filename: string;
}

export interface StorageSummary {
  planId: string;
  antapps: {
    usedBytes: number;
    quotaBytes: number;
    retentionDays: number;
    uploadsBytes?: number;
    runsBytes?: number;
  };
  chatMedia: { retentionDays: number; maxFileBytes: number };
}

export const TERMINAL_RUN_STATUSES = ['succeeded', 'failed', 'canceled'] as const;

export const studioApi = {
  listTemplates: () => api.request<{ items: StudioTemplate[] }>('GET', '/v1/studio/templates'),

  createTemplate: (payload: { name: string; description?: string; definition: unknown }) =>
    api.request<StudioTemplate>('POST', '/v1/studio/templates', payload),

  createBuiltinTemplate: () =>
    api.request<StudioTemplate>('POST', '/v1/studio/templates/builtin', {}),

  getTemplate: (templateId: string) =>
    api.request<StudioTemplate>('GET', `/v1/studio/templates/${templateId}`),

  createRun: (templateId: string, input: Record<string, unknown>) =>
    api.request<StudioRun>('POST', `/v1/studio/templates/${templateId}/runs`, { input }),

  getRun: (runId: string) => api.request<StudioRun>('GET', `/v1/studio/runs/${runId}`),

  listRuns: (templateId?: string) =>
    api.request<{ items: StudioRun[] }>(
      'GET',
      `/v1/studio/runs${templateId ? `?templateId=${encodeURIComponent(templateId)}` : ''}`
    ),

  approveStep: (runId: string, stepId: string) =>
    api.request('POST', `/v1/studio/runs/${runId}/steps/${stepId}/approve`, {}),

  retryStep: (runId: string, stepId: string) =>
    api.request('POST', `/v1/studio/runs/${runId}/steps/${stepId}/retry`, {}),

  rerunStep: (runId: string, stepId: string, params: Record<string, unknown>) =>
    api.request('POST', `/v1/studio/runs/${runId}/steps/${stepId}/rerun`, { params }),

  cancelRun: (runId: string) => api.request('POST', `/v1/studio/runs/${runId}/cancel`, {}),

  uploadVideo: (file: File, onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.uploadWithProgress<StudioUpload>('/v1/studio/uploads', formData, onProgress);
  },

  downloadArtifact: (runId: string, stepId: string, key: string) =>
    api.blob(
      `/v1/studio/runs/${runId}/steps/${stepId}/artifact?key=${encodeURIComponent(key)}`
    ),

  deleteRun: (runId: string) => api.request('DELETE', `/v1/studio/runs/${runId}`),

  deleteTemplate: (templateId: string) =>
    api.request('DELETE', `/v1/studio/templates/${templateId}`),

  deleteClip: (runId: string, stepId: string, index: number) =>
    api.request('DELETE', `/v1/studio/runs/${runId}/steps/${stepId}/clips/${index}`),

  storageSummary: () => api.request<StorageSummary>('GET', '/v1/storage/summary'),

  cleanupStorage: (statuses?: string[]) =>
    api.request<{ success: boolean; deleted: number }>(
      'POST',
      '/v1/studio/storage/cleanup',
      statuses ? { statuses } : {}
    ),
};
