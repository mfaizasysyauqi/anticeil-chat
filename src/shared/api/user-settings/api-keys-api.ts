import { api } from '@/core/network/api';

export interface ApiKeyDto {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  expiresAt?: string | null;
  lastUsedAt?: string | null;
  createdAt?: string;
}

export interface CreatedApiKeyDto extends ApiKeyDto {
  key: string;
}

export interface ApiKeyScopeOption {
  value: string;
  label: string;
}

export const API_KEY_SCOPES: ApiKeyScopeOption[] = [
  { value: 'chat:read', label: 'Chat - baca' },
  { value: 'chat:write', label: 'Chat - tulis' },
  { value: 'dm:read', label: 'DM & group DM - baca' },
  { value: 'dm:write', label: 'DM & group DM - tulis' },
  { value: 'colonies:read', label: 'Colony - baca' },
  { value: 'notes:read', label: 'Catatan - baca' },
  { value: 'notes:write', label: 'Catatan - tulis' },
  { value: 'connectors:read', label: 'Konektor - baca' },
  { value: 'connectors:write', label: 'Konektor - tulis' },
  { value: 'flow:read', label: 'Flow - baca' },
  { value: 'flow:write', label: 'Flow - tulis' },
  { value: 'account:read', label: 'Akun - baca' },
];

export const READ_ONLY_SCOPES: string[] = API_KEY_SCOPES.filter((scope) =>
  scope.value.endsWith(':read'),
).map((scope) => scope.value);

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
    scopes?: string[];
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
