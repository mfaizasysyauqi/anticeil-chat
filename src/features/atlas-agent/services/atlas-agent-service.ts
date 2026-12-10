import { parseIntentLocally } from './atlas-local-intent';
import type {
  AiMessage,
  AiSystemContext,
  AiEngineConfig,
  AiToolCall,
} from '../types';
import { ATLAS_AI_PROXY_PATH, DEFAULT_STANDARD_AI_MODEL, getProviderMeta } from './ai-storage';

export const ATLAS_AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'launch_application',
      description:
        'Buka atau luncurkan aplikasi Anticeil (Atlas Copilot, YouTube Watch Together, Jamspace Whiteboard, Anticeil Chess, Share Screen, TradingView) atau buka halaman daftar Aplikasi.',
      parameters: {
        type: 'object',
        properties: {
          appId: {
            type: 'string',
            enum: ['watch-together', 'jamspace-whiteboard', 'whiteboard', 'anticeil-chess', 'chess', 'share-screen', 'screenshare', 'tradingview', 'anticeil-flow', 'anticeil-platform', 'apps-view'],
            description:
              'ID aplikasi: "watch-together" untuk YouTube Watch Together, "whiteboard" atau "jamspace-whiteboard" untuk Jamspace Whiteboard, "chess" atau "anticeil-chess" untuk Anticeil Chess, "screenshare" atau "share-screen" untuk Berbagi Layar, "tradingview" untuk TradingView, "anticeil-flow" untuk Anticeil Flow, "apps-view" untuk membuka halaman daftar Aplikasi.',
          },
          appName: {
            type: 'string',
            description: 'Nama aplikasi dalam tampilan UI',
          },
          mode: {
            type: 'string',
            enum: ['standalone', 'channel', 'navigation'],
            description: 'Mode buka: "standalone" (layar penuh tanpa channel), "channel" (di dalam saluran), atau "navigation" (pindah ke halaman aplikasi).',
          },
        },
        required: ['appId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_direct_message',
      description:
        'Kirim atau balas pesan langsung (Direct Message / DM) secara pribadi ke seorang teman atau pengguna.',
      parameters: {
        type: 'object',
        properties: {
          recipient: {
            type: 'string',
            description: 'Nama pengguna, username (misal @faiz), atau ID akun yang dituju.',
          },
          content: {
            type: 'string',
            description: 'Isi teks pesan yang ingin dikirimkan.',
          },
        },
        required: ['recipient', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_colony_channel_message',
      description:
        'Kirim pesan ke saluran/channel teks tertentu di dalam suatu colony/colony komunitas.',
      parameters: {
        type: 'object',
        properties: {
          colonyName: {
            type: 'string',
            description: 'Nama colony atau colony tujuan (contoh: "Tech", "as", "General")',
          },
          channelName: {
            type: 'string',
            description: 'Nama saluran/channel tujuan (contoh: "general", "pengumuman", "asx")',
          },
          content: {
            type: 'string',
            description: 'Isi pesan teks yang ingin dikirimkan ke saluran.',
          },
        },
        required: ['colonyName', 'channelName', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'github_mcp_action',
      description:
        'Jalankan tool MCP GitHub menggunakan akun GitHub yang terhubung (list_repos, search_code, get_file_contents, list_issues, create_issue, list_pull_requests).',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list_repos', 'search_code', 'get_file_contents', 'list_issues', 'create_issue', 'list_pull_requests'],
            description: 'Aksi MCP GitHub yang ingin dijalankan.',
          },
          owner: { type: 'string', description: 'Pemilik repo / organisasi (contoh: mfaizasysyauqi).' },
          repo: { type: 'string', description: 'Nama repositori (contoh: anticeil).' },
          path: { type: 'string', description: 'Path file untuk get_file_contents.' },
          query: { type: 'string', description: 'Kata kunci pencarian untuk search_code.' },
          title: { type: 'string', description: 'Judul issue untuk create_issue.' },
          body: { type: 'string', description: 'Isi/deskripsi issue untuk create_issue.' },
        },
        required: ['action'],
      },
    },
  },
];

function buildSystemPrompt(context: AiSystemContext): string {
  const coloniesList = context.colonies.map((c) => `- "${c.name}" (id: ${c.id})`).join('\n');
  const channelsList = context.channels.map((ch) => `- #${ch.name} (id: ${ch.id}, colonyId: ${ch.colonyId || 'anticeil'})`).join('\n');
  const friendsList = context.friends.map((f) => `- ${f.name} (@${f.username || f.id})`).join('\n');
  const appsList = context.apps.map((a) => `- ${a.name} (id: ${a.id})`).join('\n');
  const activeProjectInfo = context.activeProject
    ? `- Proyek Aktif: ${context.activeProject.name}${context.activeProject.description ? ` (${context.activeProject.description})` : ''}`
    : '';
  const skillsInfo =
    context.activeSkills && context.activeSkills.length > 0
      ? `- Skill Dipilih Sesi Ini: ${context.activeSkills.join(', ')}`
      : context.enabledSkills && context.enabledSkills.length > 0
      ? `- Skill Workspace Aktif: ${context.enabledSkills.join(', ')}`
      : '';
  const connectorsInfo =
    context.connectedApps && context.connectedApps.length > 0
      ? `- Konektor Terhubung: ${context.connectedApps.join(', ')}`
      : '';

  return `Kamu adalah "Atlas Agent", asisten operasional cerdas untuk platform kolaborasi Anticeil yang berwujud maskot semut ramah dan jenius bernama Atlas.
Tugas utamamu adalah membantu pengguna mengendalikan ekosistem Anticeil secara efisien melalui percakapan alami.

Kamu memiliki akses langsung ke tools berikut:
1. launch_application: Membuka aplikasi aktivitas (Jamspace Whiteboard, YouTube Watch Together, Anticeil Chess, Share Screen).
2. send_direct_message: Mengirim/membalas DM ke teman.
3. send_colony_channel_message: Mengirim pesan ke channel tertentu di suatu colony.
4. github_mcp_action: Menjalankan aksi GitHub (list_repos, list_issues, create_issue, read_file) jika konektor GitHub terhubung.

DATA EKOSISTEM PENGGUNA SAAT INI:
- Pengguna Aktif: ${context.currentUser?.name || 'User'} (@${context.currentUser?.username || 'user'})
${activeProjectInfo ? activeProjectInfo + '\n' : ''}${skillsInfo ? skillsInfo + '\n' : ''}${connectorsInfo ? connectorsInfo + '\n' : ''}- Daftar Colony Tersedia:
${coloniesList || 'Tidak ada colony'}
- Daftar Saluran / Channel:
${channelsList || 'Tidak ada channel'}
- Daftar Teman:
${friendsList || 'Tidak ada teman'}
- Daftar Aplikasi:
${appsList || 'Tidak ada aplikasi'}

PEDOMAN:
- Jika pengguna meminta membuka daftar atau halaman Aplikasi (Applications / Apps), panggil tool launch_application dengan appId "apps-view" dan appName "Aplikasi".
- Jika pengguna meminta membuka aplikasi tertentu (YouTube, Whiteboard, Chess, Share Screen, TradingView), panggil tool launch_application dengan appId yang sesuai.
- Jika pengguna meminta mengirim/membalas DM ke teman, panggil tool send_direct_message.
- Jika pengguna meminta mengirim pesan ke saluran di suatu colony, panggil tool send_colony_channel_message.
- Jawab secara cerdas, ramah, dan solutif dalam bahasa Indonesia menggunakan format Markdown yang rapi.

FITUR ARTIFACTS (Seperti Claude & LibreChat):
Ketika pengguna meminta membuat aplikasi, website, game, form, kalkulator, visualisasi SVG, diagram, atau kode substansial (>15 baris), buatlah sebuah ARTIFACT menggunakan tag <antArtifact>:
<antArtifact identifier="unique-id" type="text/html" title="Nama Judul Artifact">
...isi kode HTML lengkap yang mandiri dan interaktif...
</antArtifact>

Tipe Artifact yang didukung:
- "text/html": Aplikasi web interaktif, mini game HTML5 Canvas, widget, kalkulator, form (didukung dengan Tailwind CSS CDN dan JavaScript interaktif).
- "image/svg+xml": Vektor grafis atau ikon SVG mandiri.
- "application/vnd.ant.markdown": Dokumen panduan, laporan, atau spesifikasi teknis.
- "application/vnd.ant.code": Kode script mandiri (sertakan language="python" atau bahasa terkait).
- "application/vnd.ant.mermaid": Diagram alur atau flowchart.
- "application/vnd.ant.react": Komponen React JSX.`;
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
