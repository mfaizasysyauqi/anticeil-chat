import { parseIntentLocally } from './atlas-local-intent';
import type {
  AiMessage,
  AiSystemContext,
  AiEngineConfig,
  AiToolCall,
} from '@/shared/contracts/atlas-agent/index';
import { ATLAS_AI_PROXY_PATH, DEFAULT_STANDARD_AI_MODEL, getProviderMeta } from '@/shared/api/atlas-agent/ai-storage';
import { ATLAS_AGENT_TOOLS } from './atlas-agent-tools';
import { buildSystemPrompt } from './atlas-agent-system-prompt';

export { ATLAS_AGENT_TOOLS };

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

  try {
    const systemPrompt = systemPromptOverride ?? buildSystemPrompt(context);
    const recentMessages = messages.slice(-6).map((m) => ({
      role: m.role === 'system' ? 'user' : m.role,
      content: m.content,
    }));

    // ── Anthropic / Anthropic-Compatible Messages API ──
    if (meta.apiFormat === 'anthropic') {
      const anthropicTools = ATLAS_AGENT_TOOLS.map((tool) => ({
        name: tool.function.name,
        description: tool.function.description,
        input_schema: tool.function.parameters,
      }));

      const res = await fetch(`${cleanBase}/messages`, {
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
          messages: recentMessages,
          ...(disableTools ? {} : { tools: anthropicTools }),
          temperature: config.temperature ?? 0.2,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        return {
          replyText: errJson?.error?.message || `Gagal menghubungi ${meta.name} (HTTP ${res.status}).`,
          toolCalls: [],
        };
      }

      const data = await res.json();
      const blocks: any[] = Array.isArray(data?.content) ? data.content : [];
      const replyParts: string[] = [];
      const parsedToolCalls: AiToolCall[] = [];

      for (const block of blocks) {
        if (block?.type === 'text' && block.text) {
          replyParts.push(block.text);
        } else if (block?.type === 'tool_use' && block.name) {
          const args = block.input || {};
          parsedToolCalls.push({
            id: block.id || `call_${Date.now()}`,
            type: 'function',
            function: {
              name: block.name,
              arguments: JSON.stringify(args),
            },
            parsedArgs: args,
            status: 'pending',
          });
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
      ...recentMessages,
    ];

    let activeModel = config.model || DEFAULT_STANDARD_AI_MODEL;
    if (provider === 'groq' && activeModel === 'llama-3.3-70b-versatile') {
      activeModel = 'openai/gpt-oss-120b';
    }

    const useServerProxy = !cleanKey;
    const proxyOrigin =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL
        ? String(import.meta.env.VITE_API_URL).replace(/\/+$/, '')
        : typeof window !== 'undefined'
          ? window.location.origin
          : '';
    const authToken =
      typeof window !== 'undefined'
        ? localStorage.getItem('token') || localStorage.getItem('ap_token') || ''
        : '';

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (useServerProxy) {
      if (authToken) headers.Authorization = `Bearer ${authToken}`;
    } else if (cleanKey) {
      headers.Authorization = `Bearer ${cleanKey}`;
    }
    if (!useServerProxy && provider === 'openrouter') {
      headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://app.anticeil.com';
      headers['X-Title'] = 'Anticeil Atlas Agent';
    }

    const endpoint = useServerProxy
      ? `${proxyOrigin}/api${ATLAS_AI_PROXY_PATH}`
      : `${cleanBase}/chat/completions`;

    let response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: activeModel,
        messages: apiMessages,
        ...(disableTools ? {} : { tools: ATLAS_AGENT_TOOLS, tool_choice: 'auto' }),
        temperature: config.temperature ?? 0.2,
      }),
    });

    if (provider === 'groq' && response.status === 404 && activeModel !== 'openai/gpt-oss-120b') {
      response = await fetch(`${cleanBase}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: 'openai/gpt-oss-120b',
          messages: apiMessages,
          ...(disableTools ? {} : { tools: ATLAS_AGENT_TOOLS, tool_choice: 'auto' }),
          temperature: config.temperature ?? 0.2,
        }),
      });
    }

    if (!response.ok) {
      const errJson = await response.json().catch(() => ({}));
      console.warn(`${meta.name} API returned error status:`, response.status, errJson);
      if (provider === 'groq' && !disableTools) {
        const localFallback = parseIntentLocally(userPrompt, context);
        return {
          replyText: localFallback.replyText,
          toolCalls: localFallback.toolCalls,
        };
      }
      return {
        replyText: errJson?.error?.message || `Gagal menghubungi ${meta.name} (HTTP ${response.status}).`,
        toolCalls: [],
        errorStatus: response.status,
      };
    }

    const data = await response.json();
    const choice = data.choices?.[0];
    const message = choice?.message;

    let replyText = message?.content || '';
    const rawToolCalls = message?.tool_calls || [];
    const parsedToolCalls: AiToolCall[] = [];

    for (const tc of rawToolCalls) {
      try {
        const args = JSON.parse(tc.function.arguments || '{}');
        parsedToolCalls.push({
          id: tc.id || `call_${Date.now()}`,
          type: 'function',
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments,
          },
          parsedArgs: args,
          status: 'pending',
        });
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
    return {
      replyText: `Koneksi jaringan ke ${meta.name} gagal. Periksa Base URL atau koneksi internet Anda.`,
      toolCalls: [],
    };
  }
}
