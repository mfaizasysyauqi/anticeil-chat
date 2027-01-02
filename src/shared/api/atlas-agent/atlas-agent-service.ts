import { getAuthToken } from '@/core/network/auth-token';
import { csrfHeaders } from '@/core/network/api';
import { parseIntentLocally } from './atlas-local-intent';
import type {
  AiMessage,
  AiSystemContext,
  AiEngineConfig,
  AiToolCall,
  OrganizeFolderInput,
} from '@/shared/contracts/atlas-agent/index';
import { ATLAS_AI_PROXY_PATH, DEFAULT_STANDARD_AI_MODEL, MULTIMODAL_AI_MODEL, getModelDisplayName, getProviderMeta, modelSupportsImageInput } from '@/shared/api/atlas-agent/ai-storage';
import { imageAttachments } from '@/shared/utils/atlas/image-attachment';
import { ATLAS_AGENT_TOOLS } from './atlas-agent-tools';
import { buildSystemPrompt } from './atlas-agent-system-prompt';
import { byokFetch, isRecord, readJsonError } from './byok-http';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export { ATLAS_AGENT_TOOLS };

interface AnthropicBlock {
  type?: string;
  text?: string;
  name?: string;
  id?: string;
  input?: Record<string, unknown>;
}

interface OpenAiToolCall {
  id?: string;
  name: string;
  arguments: string;
}

function anthropicBlocks(payload: unknown): AnthropicBlock[] {
  if (!isRecord(payload) || !Array.isArray(payload.content)) return [];
  return payload.content.filter(isRecord).map((block) => ({
    type: typeof block.type === 'string' ? block.type : undefined,
    text: typeof block.text === 'string' ? block.text : undefined,
    name: typeof block.name === 'string' ? block.name : undefined,
    id: typeof block.id === 'string' ? block.id : undefined,
    input: isRecord(block.input) ? block.input : undefined,
  }));
}

function openAiMessage(payload: unknown): { content?: string; toolCalls: OpenAiToolCall[] } {
  if (!isRecord(payload) || !Array.isArray(payload.choices) || payload.choices.length === 0) {
    return { toolCalls: [] };
  }
  const choice = payload.choices[0];
  if (!isRecord(choice) || !isRecord(choice.message)) return { toolCalls: [] };
  const message = choice.message;
  const toolCalls = Array.isArray(message.tool_calls)
    ? message.tool_calls
        .filter(isRecord)
        .map((call) => {
          const fn = isRecord(call.function) ? call.function : {};
          return {
            id: typeof call.id === 'string' ? call.id : undefined,
            name: typeof fn.name === 'string' ? fn.name : '',
            arguments: typeof fn.arguments === 'string' ? fn.arguments : '',
          };
        })
        .filter((call) => call.name !== '')
    : [];
  return {
    content: typeof message.content === 'string' ? message.content : undefined,
    toolCalls,
  };
}

function toAiToolCall(
  rawName: string,
  rawId: string | undefined,
  rawArgs: unknown,
  argumentText: string
): AiToolCall | null {
  const args = isRecord(rawArgs) ? rawArgs : {};
  const text = (value: unknown): string | undefined =>
    typeof value === 'string' ? value : undefined;
  const id = rawId || `call_${Date.now()}`;

  if (rawName.startsWith('mcp__')) {
    return {
      id,
      type: 'function',
      function: { name: rawName, arguments: argumentText },
      parsedArgs: args,
      status: 'pending',
    };
  }

  switch (rawName) {
    case 'launch_application': {
      const appId = text(args.appId);
      if (!appId) return null;
      const mode =
        args.mode === 'standalone' || args.mode === 'channel' || args.mode === 'navigation'
          ? args.mode
          : undefined;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          appId,
          appName: text(args.appName),
          mode,
          colonyName: text(args.colonyName),
          channelName: text(args.channelName),
        },
        status: 'pending',
      };
    }
    case 'send_direct_message': {
      const recipient = text(args.recipient);
      const content = text(args.content);
      if (!recipient || !content) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: { recipient, content },
        status: 'pending',
      };
    }
    case 'send_colony_channel_message': {
      const colonyName = text(args.colonyName);
      const channelName = text(args.channelName);
      const content = text(args.content);
      if (!colonyName || !channelName || !content) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: { colonyName, channelName, content },
        status: 'pending',
      };
    }
    case 'github_mcp_action': {
      const action = text(args.action);
      if (!action) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          action,
          owner: text(args.owner),
          repo: text(args.repo),
          path: text(args.path),
          query: text(args.query),
          title: text(args.title),
          body: text(args.body),
        },
        status: 'pending',
      };
    }
    case 'search_meeting_notes': {
      const query = text(args.query);
      if (!query) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          query,
          limit: typeof args.limit === 'number' ? args.limit : undefined,
        },
        status: 'pending',
      };
    }
    case 'get_meeting_note': {
      const meetingId = text(args.meetingId);
      if (!meetingId) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          meetingId,
          includeTranscript:
            typeof args.includeTranscript === 'boolean' ? args.includeTranscript : undefined,
        },
        status: 'pending',
      };
    }
    case 'organize_folders': {
      const folders = toOrganizeFolderInputs(args.folders);
      if (!folders) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          folders,
          summary: text(args.summary),
        },
        status: 'pending',
      };
    }
    case 'chrome_browser_action': {
      const action = text(args.action);
      if (!action) return null;
      return {
        id,
        type: 'function',
        function: { name: rawName, arguments: argumentText },
        parsedArgs: {
          action,
          url: text(args.url),
          selector: text(args.selector),
          text: text(args.text),
          x: typeof args.x === 'number' ? args.x : undefined,
          y: typeof args.y === 'number' ? args.y : undefined,
          deltaY: typeof args.deltaY === 'number' ? args.deltaY : undefined,
        },
        status: 'pending',
      };
    }
    default:
      return null;
  }
}

function toOrganizeFolderInputs(value: unknown): OrganizeFolderInput[] | null {
  if (!Array.isArray(value)) return null;
  const folders = value
    .filter(isRecord)
    .map((folder) => {
      const name = typeof folder.name === 'string' ? folder.name.trim() : '';
      const items = Array.isArray(folder.items)
        ? folder.items
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter((item) => item !== '')
        : [];
      return { name, items };
    })
    .filter((folder) => folder.name !== '' && folder.items.length > 0);
  return folders.length > 0 ? folders : null;
}

const CREATIVE_REQUEST =
  /(animasi|gambar|ilustrasi|video|game|kalkulator|svg|diagram|poster|desain|website|aplikasi)/i;
const CREATION_VERB = /(buat|bikin|generate|gambar|animasikan|render|rancang|desain)/i;
const OPEN_OR_ACTION_VERB = /(^|\s)(buka|open|jalankan|launch|kirim|balas)(\s|$)/i;

function hasRecentArtifact(messages: AiMessage[]): boolean {
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');
  const content = lastAssistant?.content || '';
  return content.includes('<antArtifact') || content.includes(':::artifact{');
}

function isCreationRequest(prompt: string, messages: AiMessage[]): boolean {
  if (OPEN_OR_ACTION_VERB.test(prompt)) return false;
  if (CREATIVE_REQUEST.test(prompt) && CREATION_VERB.test(prompt)) return true;
  return hasRecentArtifact(messages);
}

function pickModelForMessages(model: string | undefined, messages: AiMessage[]): string {
  const requested = model || DEFAULT_STANDARD_AI_MODEL;
  const hasImages = messages.some((message) => (message.attachments?.length ?? 0) > 0);
  if (hasImages && !modelSupportsImageInput(requested)) {
    return MULTIMODAL_AI_MODEL;
  }
  return requested;
}

export async function executeAtlasAgentCommand({
  messages,
  context,
  config,
  systemPromptOverride,
  disableTools = false,
}: {
  messages: AiMessage[];
  context: AiSystemContext;
  config: AiEngineConfig;
  systemPromptOverride?: string;
  disableTools?: boolean;
}): Promise<{ replyText: string; toolCalls: AiToolCall[]; errorStatus?: number }> {
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const userPrompt = lastUserMsg?.content || '';
  const activeTools = [
    ...ATLAS_AGENT_TOOLS.filter(
      (tool) =>
        !(isCreationRequest(userPrompt, messages) && tool.function.name === 'launch_application') &&
        !(tool.function.name === 'chrome_browser_action' && !isTauriRuntime()),
    ),
    ...(context.mcpTools ?? []),
  ];

  const provider = config.provider || 'openrouter';
  const meta = getProviderMeta(provider);
  const cleanKey = (config.apiKey || '').trim();
  const cleanBase = (config.baseUrl || meta.defaultBaseUrl).trim().replace(/\/+$/, '');

  // If Groq without key, use local heuristic parser for Atlas Agent, or prompt for key in direct chat mode
  if (provider === 'groq' && (!cleanKey || !cleanKey.startsWith('gsk_'))) {
    if (disableTools) {
      return {
        replyText: `API Key untuk **${meta.name}** belum dikonfigurasi. Klik ikon Pengaturan AI untuk mengisi API Key atau pilih provider lain.`,
        toolCalls: [],
      };
    }
    await new Promise((r) => setTimeout(r, 450));
    return parseIntentLocally(userPrompt, context);
  }

  if (provider !== 'groq' && provider !== 'openai_compatible' && provider !== 'openrouter' && !cleanKey) {
    return {
      replyText: `API Key untuk **${meta.name}** belum dikonfigurasi. Silakan buka Pengaturan Kunci API untuk mengisi kunci dan menguji model.`,
      toolCalls: [],
    };
  }

  const activeModel = pickModelForMessages(config.model, messages);

  try {
    const systemPrompt = systemPromptOverride ?? buildSystemPrompt(context);
    const supportsImages = modelSupportsImageInput(config.model);
    const recentMessages = messages.slice(-6).map((m) => ({
      role: m.role === 'system' ? 'user' : m.role,
      message: m,
    }));

    // ── Anthropic / Anthropic-Compatible Messages API ──
    if (meta.apiFormat === 'anthropic') {
      const anthropicTools = activeTools.map((tool) => ({
        name: tool.function.name,
        description: tool.function.description,
        input_schema: tool.function.parameters,
      }));

      const res = await byokFetch(`${cleanBase}/messages`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': cleanKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: config.model || 'claude-3-5-sonnet-latest',
          max_tokens: 4096,
          system: systemPrompt,
          messages: recentMessages.map(({ role, message }) => ({
            role,
            content: toAnthropicContent(message, supportsImages),
          })),
          ...(disableTools ? {} : { tools: anthropicTools }),
          temperature: config.temperature ?? 0.2,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        return {
          replyText: readJsonError(errJson) || `Gagal menghubungi ${meta.name} (HTTP ${res.status}).`,
          toolCalls: [],
        };
      }

      const data = await res.json().catch(() => null);
      const blocks = anthropicBlocks(data);
      const replyParts: string[] = [];
      const parsedToolCalls: AiToolCall[] = [];

      for (const block of blocks) {
        if (block.type === 'text' && block.text) {
          replyParts.push(block.text);
        } else if (block.type === 'tool_use' && block.name) {
          const call = toAiToolCall(
            block.name,
            block.id,
            block.input,
            JSON.stringify(block.input || {})
          );
          if (call) parsedToolCalls.push(call);
        }
      }

      let replyText = replyParts.join('\n').trim();
      if (!replyText && parsedToolCalls.length > 0) {
        replyText = 'Saya telah menyiapkan perintah berikut untuk dijalankan:';
      }
      return {
        replyText: replyText || 'Perintah diproses.',
        toolCalls: parsedToolCalls,
      };
    }

    // ── OpenAI-Compatible Chat Completions API (Groq, Gemini, OpenAI, OpenRouter, OpenAI Compat) ──
    const apiMessages = [
      { role: 'system', content: systemPrompt },
      ...recentMessages.map(({ role, message }) => ({
        role,
        content: toOpenAiContent(message, supportsImages),
      })),
    ];

    const isRoutedModel = /^(openrouter|groq|together|fireworks|cerebras|deepseek|xai)\//.test(
      activeModel
    );

    const useServerProxy = !cleanKey || isRoutedModel;
    const requestTimeoutMs = useServerProxy ? 120_000 : undefined;
    const proxyOrigin =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
        ? String(import.meta.env.VITE_API_URL).replace(/\/+$/, '')
        : typeof window !== 'undefined'
          ? window.location.origin
          : '';
    const authToken =
      typeof window !== 'undefined'
        ? getAuthToken() || ''
        : '';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...csrfHeaders(),
    };
    if (useServerProxy) {
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
    } else if (cleanKey) {
      headers.Authorization = `Bearer ${cleanKey}`;
    }
    if (!useServerProxy && provider === 'openrouter') {
      headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://anticeil.com/chat';
      headers['X-Title'] = 'Anticeil Atlas Agent';
    }

    const endpoint = useServerProxy
      ? `${proxyOrigin}/api${ATLAS_AI_PROXY_PATH}`
      : `${cleanBase}/chat/completions`;

    const directModel =
      !useServerProxy && provider === 'openrouter'
        ? activeModel.replace(/^openrouter\//, '')
        : activeModel;

    const buildBody = (model: string) =>
      JSON.stringify({
        model,
        messages: apiMessages,
        ...(disableTools
          ? {}
          : {
              tools: activeTools,
              tool_choice: isCreationRequest(userPrompt, messages) ? 'none' : 'auto',
            }),
        temperature: config.temperature ?? 0.2,
      });

    let response = await byokFetch(endpoint, {
      method: 'POST',
      headers,
      body: buildBody(directModel),
      timeoutMs: requestTimeoutMs,
    });

    if (!response.ok && !useServerProxy && (response.status === 401 || response.status === 403)) {
      const proxyHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...csrfHeaders(),
      };
      if (authToken) proxyHeaders.Authorization = `Bearer ${authToken}`;

      const proxyResponse = await byokFetch(`${proxyOrigin}/api${ATLAS_AI_PROXY_PATH}`, {
        method: 'POST',
        headers: proxyHeaders,
        body: buildBody(activeModel),
        timeoutMs: 120_000,
      });

      if (proxyResponse.ok) response = proxyResponse;
    }

    if (!response.ok) {
      const errJson = await response.json().catch(() => null);
      console.warn(`${meta.name} API returned error status:`, response.status, errJson);
      if (provider === 'groq' && !disableTools) {
        const localFallback = parseIntentLocally(userPrompt, context);
        return {
          replyText: localFallback.replyText,
          toolCalls: localFallback.toolCalls,
        };
      }
      return {
        replyText: readJsonError(errJson) || `Gagal menghubungi ${meta.name} (HTTP ${response.status}).`,
        toolCalls: [],
        errorStatus: response.status,
      };
    }

    const data = await response.json().catch(() => null);
    const message = openAiMessage(data);

    let replyText = message.content || '';
    const parsedToolCalls: AiToolCall[] = [];

    for (const tc of message.toolCalls) {
      try {
        const args: unknown = JSON.parse(tc.arguments || '{}');
        const call = toAiToolCall(tc.name, tc.id, args, tc.arguments);
        if (call) parsedToolCalls.push(call);
      } catch (err) {
        console.warn('Failed to parse tool call args', err);
      }
    }

    if (!replyText && parsedToolCalls.length > 0) {
      replyText = 'Saya telah menyiapkan perintah berikut untuk dijalankan:';
    }

    return {
      replyText: replyText || 'Perintah diproses.',
      toolCalls: parsedToolCalls,
    };
  } catch (error) {
    console.warn(`${meta.name} API call failed with network error`, error);
    if (provider === 'groq' && !disableTools) {
      return parseIntentLocally(userPrompt, context);
    }
    const detail = error instanceof Error ? error.message : String(error);
    return {
      replyText: `Koneksi jaringan ke ${meta.name} gagal (model: ${getModelDisplayName(activeModel)}). ${detail} Periksa Base URL atau koneksi internet Anda.`,
      toolCalls: [],
    };
  }
}

type ChatContent = string | unknown[];

function toOpenAiContent(message: AiMessage, supportsImages: boolean): ChatContent {
  const attachments = supportsImages ? message.attachments ?? [] : [];
  const text = withImageNote(message, supportsImages);

  if (attachments.length === 0) return text;

  return [
    ...(text ? [{ type: 'text', text }] : []),
    ...attachments.map(imageAttachments.toOpenAiPart),
  ];
}

function toAnthropicContent(message: AiMessage, supportsImages: boolean): ChatContent {
  const blocks = (supportsImages ? message.attachments ?? [] : [])
    .map(imageAttachments.toAnthropicBlock)
    .filter((block): block is NonNullable<typeof block> => block !== null);
  const text = withImageNote(message, supportsImages);

  if (blocks.length === 0) return text;

  return [...(text ? [{ type: 'text', text }] : []), ...blocks];
}

function withImageNote(message: AiMessage, supportsImages: boolean): string {
  if (supportsImages || !message.attachments?.length) return message.content;
  const names = message.attachments.map((attachment) => attachment.name).join(', ');
  return `${message.content}${message.content ? '\n' : ''}[Gambar dilampirkan: ${names}]`;
}
