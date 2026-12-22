import { api } from '@/core/network/api';

export interface McpToolDto {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export type McpAuthType = 'headers' | 'oauth';

export type McpServerStatus = 'connected' | 'pending' | 'needs_reauth';

export interface McpServerDto {
  id: string;
  name: string;
  url: string;
  headerKeys: string[];
  tools: McpToolDto[];
  protocolVersion?: string;
  lastCheckedAt?: string;
  lastError?: string | null;
  createdAt?: string;
  authType?: McpAuthType;
  status?: McpServerStatus;
}

export interface McpHeaderInput {
  key: string;
  value: string;
}

export interface McpCallResult {
  text: string;
  isError: boolean;
}

export interface McpCreateInput {
  name: string;
  url: string;
  headers?: McpHeaderInput[];
  authType?: McpAuthType;
  clientId?: string;
  clientSecret?: string;
}

export interface McpCreateResult {
  server: McpServerDto;
  authorizeUrl?: string;
}

export const mcpServersApi = {
  list: async (): Promise<McpServerDto[]> => {
    const res = await api.request<{ success: boolean; servers: McpServerDto[] }>(
      'GET',
      '/v1/connectors/mcp/servers',
    );
    return Array.isArray(res?.servers) ? res.servers : [];
  },

  create: async (payload: McpCreateInput): Promise<McpCreateResult> => {
    const res = await api.request<{
      success: boolean;
      server: McpServerDto;
      authorizeUrl?: string;
    }>('POST', '/v1/connectors/mcp/servers', payload);
    return { server: res.server, authorizeUrl: res.authorizeUrl };
  },

  test: async (id: string): Promise<McpServerDto> => {
    const res = await api.request<{ success: boolean; server: McpServerDto }>(
      'POST',
      `/v1/connectors/mcp/servers/${encodeURIComponent(id)}/test`,
    );
    return res.server;
  },

  remove: async (id: string): Promise<void> => {
    await api.request('DELETE', `/v1/connectors/mcp/servers/${encodeURIComponent(id)}`);
  },

  oauthStart: async (id: string): Promise<string> => {
    const res = await api.request<{ success: boolean; authorizeUrl: string }>(
      'POST',
      `/v1/connectors/mcp/servers/${encodeURIComponent(id)}/oauth/start`,
    );
    return res.authorizeUrl;
  },

  oauthDisconnect: async (id: string): Promise<void> => {
    await api.request(
      'POST',
      `/v1/connectors/mcp/servers/${encodeURIComponent(id)}/oauth/disconnect`,
    );
  },

  callTool: async (
    id: string,
    tool: string,
    args: Record<string, unknown>,
  ): Promise<McpCallResult> => {
    const res = await api.request<{ success: boolean; result: McpCallResult }>(
      'POST',
      `/v1/connectors/mcp/servers/${encodeURIComponent(id)}/call`,
      { tool, arguments: args },
    );
    return res.result;
  },
};
