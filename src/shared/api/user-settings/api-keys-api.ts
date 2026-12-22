import { api } from '@/core/network/api';

export interface ApiKeyDto {
  id: string;
  name: string;
  keyPrefix: string;
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt?: string;
}

export interface CreatedApiKeyDto extends ApiKeyDto {
  key: string;
}

export const apiKeysApi = {
  list: async (): Promise<ApiKeyDto[]> => {
    const res = await api.request<{ success: boolean; keys: ApiKeyDto[] }>(
      'GET',
      '/v1/users/me/api-keys',
    );
    return Array.isArray(res?.keys) ? res.keys : [];
  },

  create: async (payload: {
    name: string;
    expiresInDays?: number;
  }): Promise<CreatedApiKeyDto> => {
    const res = await api.request<{ success: boolean; key: CreatedApiKeyDto }>(
      'POST',
      '/v1/users/me/api-keys',
      payload,
    );
    return res.key;
  },

  revoke: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/users/me/api-keys/${encodeURIComponent(id)}`);
  },
};
