import { api } from '@/core/network/api';

export interface McpToolDto {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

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
}

export interface McpHeaderInput {
  key: string;
  value: string;
}

export interface McpCallResult {
  text: string;
  isError: boolean;
}

export const mcpServersApi = {
  list: async (): Promise<McpServerDto[]> => {
    const res = await api.request<{ success: boolean; servers: McpServerDto[] }>(
      'GET',
      '/v1/connectors/mcp/servers',
    );
    return Array.isArray(res?.servers) ? res.servers : [];
  },

  create: async (payload: {
    name: string;
    url: string;
    headers: McpHeaderInput[];
  }): Promise<McpServerDto> => {
    const res = await api.request<{ success: boolean; server: McpServerDto }>(
      'POST',
      '/v1/connectors/mcp/servers',
      payload,
    );
    return res.server;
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
