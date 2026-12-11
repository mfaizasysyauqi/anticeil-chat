import { env } from '../../../../core/config/env';

export const GROQ_CHAT_BASE = 'https://api.groq.com/openai/v1';

export const OPENAI_CHAT_BASE = 'https://api.openai.com/v1';

export const OPENROUTER_CHAT_BASE = 'https://openrouter.ai/api/v1';

export const ANTHROPIC_API_BASE = 'https://api.anthropic.com/v1';

export const PROVIDER_DEFAULT_BASES: Record<string, { apiFormat: 'openai' | 'anthropic'; baseUrl: string; defaultModel: string }> = {
  groq: { apiFormat: 'openai', baseUrl: GROQ_CHAT_BASE, defaultModel: 'openai/gpt-oss-120b' },
  gemini: { apiFormat: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.5-flash' },
  claude: { apiFormat: 'anthropic', baseUrl: ANTHROPIC_API_BASE, defaultModel: 'claude-3-5-sonnet-latest' },
  openai: { apiFormat: 'openai', baseUrl: OPENAI_CHAT_BASE, defaultModel: 'gpt-4o-mini' },
  openrouter: { apiFormat: 'openai', baseUrl: OPENROUTER_CHAT_BASE, defaultModel: 'openrouter/free' },
  grok: { apiFormat: 'openai', baseUrl: 'https://api.x.ai/v1', defaultModel: 'grok-2-latest' },
  deepseek: { apiFormat: 'openai', baseUrl: 'https://api.deepseek.com/v1', defaultModel: 'deepseek-chat' },
  kimi: { apiFormat: 'openai', baseUrl: 'https://api.moonshot.ai/v1', defaultModel: 'moonshot-v1-8k' },
  zai: { apiFormat: 'openai', baseUrl: 'https://api.z.ai/api/paas/v4', defaultModel: 'glm-4-flash' },
  mistral: { apiFormat: 'openai', baseUrl: 'https://api.mistral.ai/v1', defaultModel: 'mistral-small-latest' },
  qwen: { apiFormat: 'openai', baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-plus' },
  minimax: { apiFormat: 'openai', baseUrl: 'https://api.minimax.io/v1', defaultModel: 'MiniMax-Text-01' },
  perplexity: { apiFormat: 'openai', baseUrl: 'https://api.perplexity.ai', defaultModel: 'sonar' },
  together: { apiFormat: 'openai', baseUrl: 'https://api.together.xyz/v1', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct-Turbo' },
  fireworks: { apiFormat: 'openai', baseUrl: 'https://api.fireworks.ai/inference/v1', defaultModel: 'accounts/fireworks/models/llama-v3p3-70b-instruct' },
  cerebras: { apiFormat: 'openai', baseUrl: 'https://api.cerebras.ai/v1', defaultModel: 'llama-3.3-70b' },
  sambanova: { apiFormat: 'openai', baseUrl: 'https://api.sambanova.ai/v1', defaultModel: 'Meta-Llama-3.3-70B-Instruct' },
  nvidia: { apiFormat: 'openai', baseUrl: 'https://integrate.api.nvidia.com/v1', defaultModel: 'meta/llama-3.3-70b-instruct' },
  cohere: { apiFormat: 'openai', baseUrl: 'https://api.cohere.ai/compatibility/v1', defaultModel: 'command-r-plus' },
  github: { apiFormat: 'openai', baseUrl: 'https://models.inference.ai.azure.com', defaultModel: 'gpt-4o-mini' },
  huggingface: { apiFormat: 'openai', baseUrl: 'https://router.huggingface.co/v1', defaultModel: 'Qwen/Qwen2.5-72B-Instruct' },
  ollama: { apiFormat: 'openai', baseUrl: 'http://localhost:11434/v1', defaultModel: 'llama3.2' },
  lmstudio: { apiFormat: 'openai', baseUrl: 'http://localhost:1234/v1', defaultModel: 'local-model' },
  openai_compatible: { apiFormat: 'openai', baseUrl: OPENAI_CHAT_BASE, defaultModel: 'gpt-4o-mini' },
  anthropic_compatible: { apiFormat: 'anthropic', baseUrl: ANTHROPIC_API_BASE, defaultModel: 'claude-3-5-sonnet-latest' },
};

export function getServerFallbackAiTarget(): {
  provider: string;
  apiFormat: 'openai' | 'anthropic';
  baseUrl: string;
  apiKey: string;
  model: string;
} | null {
  if (env.ai.groqApiKey()) {
    return {
      provider: 'groq',
      apiFormat: 'openai',
      baseUrl: GROQ_CHAT_BASE,
      apiKey: env.ai.groqApiKey(),
      model: 'openai/gpt-oss-120b',
    };
  }
  if (env.ai.openrouterApiKey()) {
    return {
      provider: 'openrouter',
      apiFormat: 'openai',
      baseUrl: OPENROUTER_CHAT_BASE,
      apiKey: env.ai.openrouterApiKey(),
      model: env.ai.openrouterModel(),
    };
  }
  if (env.ai.openaiApiKey()) {
    return {
      provider: 'openai',
      apiFormat: 'openai',
      baseUrl: OPENAI_CHAT_BASE,
      apiKey: env.ai.openaiApiKey(),
      model: 'gpt-4o-mini',
    };
  }
  if (env.ai.anthropicApiKey()) {
    return {
      provider: 'claude',
      apiFormat: 'anthropic',
      baseUrl: ANTHROPIC_API_BASE,
      apiKey: env.ai.anthropicApiKey(),
      model: 'claude-3-5-sonnet-latest',
    };
  }
  return null;
}
