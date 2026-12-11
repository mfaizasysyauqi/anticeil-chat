import crypto from 'crypto';

const EPHEMERAL_JWT_SECRET = crypto.randomBytes(48).toString('hex');
let warnedMissingJwtSecret = false;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://app.anticeil.com',
  'https://dev-app.anticeil.com',
  'https://dev.app.anticeil.com',
  'https://chat.anticeil.com',
  'https://anticeil.com',
  'https://www.anticeil.com',
  'tauri://localhost',
  'https://tauri.localhost',
  'http://tauri.localhost',
];

function normalizeOriginCandidate(value: string): string {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed === 'tauri://localhost') return trimmed;
  try {
    return new URL(trimmed).origin.toLowerCase();
  } catch {
    return '';
  }
}

export const env = {
  port: Number(process.env.CHAT_API_PORT || process.env.PORT || 3007),
  frontendUrl: (process.env.CHAT_FRONTEND_URL || process.env.AP_FRONTEND_URL || 'https://chat.anticeil.com').replace(/\/+$/, ''),
  oauthRedirectBaseUrl: (process.env.AP_FRONTEND_URL || process.env.CHAT_FRONTEND_URL || 'https://app.anticeil.com').replace(/\/+$/, ''),
  jwtSecret: () => {
    const configured = (process.env.AP_JWT_SECRET || process.env.JWT_SECRET || '').trim();
    if (configured) return configured;
    if (!warnedMissingJwtSecret) {
      warnedMissingJwtSecret = true;
      console.warn('[env] WARNING: AP_JWT_SECRET / JWT_SECRET is not set; using ephemeral per-process secret.');
    }
    return EPHEMERAL_JWT_SECRET;
  },
  adminEmails: (): string[] => {
    const configured = (process.env.PLATFORM_ADMIN_EMAILS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    return configured.length > 0 ? configured : ['anticeil.official@gmail.com'];
  },
  isOfficialPlatformAdminEmail: (email?: string | null): boolean => {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return false;
    return env.adminEmails().includes(clean);
  },
  allowedOrigins: (): string[] => {
    const extras = (process.env.ALLOWED_CORS_ORIGINS || process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map(normalizeOriginCandidate)
      .filter(Boolean);
    const set = new Set<string>();
    for (const candidate of [
      env.frontendUrl,
      env.oauthRedirectBaseUrl,
      ...DEFAULT_ALLOWED_ORIGINS,
      ...extras,
    ]) {
      const normalized = normalizeOriginCandidate(candidate);
      if (normalized) set.add(normalized);
    }
    return Array.from(set);
  },
  isAllowedOrigin: (origin?: string | null): boolean => {
    if (!origin) return false;
    const raw = origin.trim();
    if (!raw || raw === 'null') return false;
    const normalized = normalizeOriginCandidate(raw);
    if (!normalized) return false;
    if (env.allowedOrigins().includes(normalized)) return true;
    const allowLocal =
      process.env.NODE_ENV !== 'production' ||
      process.env.ALLOW_LOCALHOST_CORS === 'true' ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(env.frontendUrl);
    if (allowLocal && /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i.test(normalized)) {
      return true;
    }
    return false;
  },
  postgres: {
    connectionString: (process.env.DATABASE_URL || process.env.AP_POSTGRES_URL || '').trim(),
    host: (process.env.AP_POSTGRES_HOST || 'postgres').trim(),
    port: Number(process.env.AP_POSTGRES_PORT || 5432),
    database: (process.env.AP_POSTGRES_DATABASE || 'activepieces').trim(),
    user: (process.env.AP_POSTGRES_USERNAME || 'postgres').trim(),
    password: process.env.AP_POSTGRES_PASSWORD || '',
  },
  google: {
    clientId: () =>
      (process.env.GOOGLE_CLIENT_ID || process.env.AP_GOOGLE_CLIENT_ID || '').trim(),
    clientSecret: () =>
      (process.env.GOOGLE_CLIENT_SECRET || process.env.AP_GOOGLE_CLIENT_SECRET || '').trim(),
    redirectUri: () =>
      (
        process.env.GOOGLE_REDIRECT_URI ||
        process.env.AUTH_REDIRECT_URI ||
        `${(process.env.AP_FRONTEND_URL || process.env.CHAT_FRONTEND_URL || 'https://app.anticeil.com').replace(/\/+$/, '')}/redirect`
      ).trim(),
  },
  s3: {
    endpoint: () => (process.env.AP_S3_ENDPOINT || process.env.S3_ENDPOINT || '').trim(),
    region: () => (process.env.AP_S3_REGION || process.env.S3_REGION || 'auto').trim(),
    bucket: () => (process.env.AP_S3_BUCKET || process.env.S3_BUCKET || '').trim(),
    accessKeyId: () => (process.env.AP_S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY_ID || '').trim(),
    secretAccessKey: () => (process.env.AP_S3_SECRET_ACCESS_KEY || process.env.S3_SECRET_ACCESS_KEY || '').trim(),
    publicUrl: () => (process.env.AP_S3_PUBLIC_URL || process.env.S3_PUBLIC_URL || '').trim().replace(/\/+$/, ''),
    keyPrefix: () =>
      (process.env.AP_S3_KEY_PREFIX || process.env.S3_KEY_PREFIX || '')
        .trim()
        .replace(/^\/+|\/+$/g, ''),
  },
  mayar: {
    apiKey: () => (process.env.MAYAR_API_KEY || '').trim(),
    baseUrl: () => (process.env.MAYAR_BASE_URL || 'https://api.mayar.id/hl/v1').replace(/\/+$/, ''),
    webhookToken: () => (process.env.MAYAR_WEBHOOK_TOKEN || '').trim(),
  },
  livekit: {
    url: () => (process.env.LIVEKIT_URL || '').trim(),
    apiKey: () => (process.env.LIVEKIT_API_KEY || '').trim(),
    apiSecret: () => (process.env.LIVEKIT_API_SECRET || '').trim(),
  },
  github: {
    clientId: () =>
      (process.env.GITHUB_CLIENT_ID || process.env.AP_GITHUB_CLIENT_ID || process.env.GH_OAUTH_CLIENT_ID || '').trim(),
    clientSecret: () =>
      (process.env.GITHUB_CLIENT_SECRET || process.env.AP_GITHUB_CLIENT_SECRET || process.env.GH_OAUTH_CLIENT_SECRET || '').trim(),
    callbackUrl: () =>
      (process.env.GITHUB_CALLBACK_URL || '').trim() ||
      `${(process.env.CHAT_FRONTEND_URL || process.env.AP_FRONTEND_URL || 'https://chat.anticeil.com').replace(/\/+$/, '')}/api/v1/connectors/github/callback`,
  },
  ai: {
    groqApiKey: () => (process.env.GROQ_API_KEY || process.env.AP_GROQ_API_KEY || '').trim(),
    openaiApiKey: () => (process.env.OPENAI_API_KEY || process.env.AP_OPENAI_API_KEY || '').trim(),
    anthropicApiKey: () => (process.env.ANTHROPIC_API_KEY || process.env.AP_ANTHROPIC_API_KEY || '').trim(),
    openrouterApiKey: () => (process.env.AP_OPENROUTER_API_KEY || process.env.OPENROUTER_API_KEY || '').trim(),
    openrouterModel: () => (process.env.AP_OPENROUTER_FAST_MODEL || process.env.AP_OPENROUTER_SMART_MODEL || 'openrouter/free').trim(),
    omnirouteBaseUrl: () => (process.env.AP_OMNIROUTE_BASE_URL || 'http://172.18.0.1:20129/v1').trim().replace(/\/+$/, ''),
    omnirouteApiKey: () => (process.env.AP_OMNIROUTE_API_KEY || '').trim(),
    omnirouteTextModel: () => (process.env.AP_OMNIROUTE_TEXT_MODEL || 'openrouter/meta/muse-ember-1.1:free').trim(),
    elevenLabsApiKey: () => (process.env.ELEVENLABS_API_KEY || process.env.AP_ELEVENLABS_API_KEY || '').trim(),
    kokoroTtsUrl: () => (process.env.KOKORO_TTS_URL || process.env.AP_KOKORO_TTS_URL || '').trim().replace(/\/+$/, ''),
    huggingfaceToken: () => (process.env.HF_TOKEN || process.env.HUGGINGFACE_TOKEN || '').trim(),
  },
  copilot: {
    dailySpendCapUsd: () => {
      const n = Number(process.env.COPILOT_DAILY_SPEND_CAP_USD || 25);
      return Number.isFinite(n) && n > 0 ? n : 25;
    },
    freeTrialSeconds: () => {
      const n = Number(process.env.COPILOT_FREE_TRIAL_SECONDS || 240);
      return Number.isFinite(n) && n >= 180 && n <= 300 ? n : 240;
    },
    freeWarmupDailySeconds: () => {
      const n = Number(process.env.COPILOT_FREE_WARMUP_SECONDS || 900);
      return Number.isFinite(n) && n > 0 ? n : 900;
    },
  },
};
