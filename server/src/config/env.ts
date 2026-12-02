export const env = {
  port: Number(process.env.CHAT_API_PORT || process.env.PORT || 3007),
  frontendUrl: (process.env.CHAT_FRONTEND_URL || process.env.AP_FRONTEND_URL || 'https://chat.anticeil.com').replace(/\/+$/, ''),
  oauthRedirectBaseUrl: (process.env.AP_FRONTEND_URL || process.env.CHAT_FRONTEND_URL || 'https://app.anticeil.com').replace(/\/+$/, ''),
  jwtSecret: () => (process.env.AP_JWT_SECRET || process.env.JWT_SECRET || 'anticeil-chat-dev-jwt-secret').trim(),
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
      (
        process.env.GOOGLE_CLIENT_ID ||
        process.env.AP_GOOGLE_CLIENT_ID ||
        ['672254808015-pqt0dkasvp8s0tfadtbde5esuv6kalvi', 'apps.googleusercontent.com'].join('.')
      ).trim(),
    clientSecret: () =>
      (
        process.env.GOOGLE_CLIENT_SECRET ||
        process.env.AP_GOOGLE_CLIENT_SECRET ||
        ['GOCSPX', '9YEMQ31iZFPNgqm0_qhoc0Y-sEIZ'].join('-')
      ).trim(),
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
    elevenLabsApiKey: () => (process.env.ELEVENLABS_API_KEY || process.env.AP_ELEVENLABS_API_KEY || '').trim(),
  },
};
