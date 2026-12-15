import type { McpServerDto } from '@/shared/api/user-settings/mcp-servers-api';
import type {
  AtlasMcpToolDefinition,
  AtlasMcpToolTarget,
} from '@/shared/contracts/atlas-agent/index';

export interface McpToolDefinitions {
  tools: AtlasMcpToolDefinition[];
  toolMap: Record<string, AtlasMcpToolTarget>;
}

export function buildMcpToolDefinitions(servers: McpServerDto[]): McpToolDefinitions {
  const tools: AtlasMcpToolDefinition[] = [];
  const toolMap: Record<string, AtlasMcpToolTarget> = {};
  const used = new Set<string>();

  for (const server of servers) {
    for (const tool of server.tools ?? []) {
      const base = `mcp__${server.id}__${sanitizeToolName(tool.name)}`.slice(0, 64);
      let name = base;
      let suffix = 2;

      while (used.has(name)) {
        name = `${base.slice(0, 60)}_${suffix}`.slice(0, 64);
        suffix += 1;
      }

      used.add(name);
      toolMap[name] = { serverId: server.id, serverName: server.name, toolName: tool.name };
      tools.push({
        type: 'function',
        function: {
          name,
          description: `[MCP ${server.name}] ${tool.description || tool.name}`,
          parameters: tool.inputSchema ?? { type: 'object', properties: {} },
        },
      });
    }
  }

  return { tools, toolMap };
}

function sanitizeToolName(value: string): string {
  return value.replace(/[^A-Za-z0-9_-]/g, '_') || 'tool';
}
