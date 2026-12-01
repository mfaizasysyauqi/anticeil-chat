export const env = {
  port: Number(process.env.CHAT_API_PORT || process.env.PORT || 3007),
  frontendUrl: (process.env.AP_FRONTEND_URL || 'https://app.anticeil.com').replace(/\/+$/, ''),
  postgres: {
    connectionString: (process.env.DATABASE_URL || process.env.AP_POSTGRES_URL || '').trim(),
    host: (process.env.AP_POSTGRES_HOST || 'postgres').trim(),
    port: Number(process.env.AP_POSTGRES_PORT || 5432),
    database: (process.env.AP_POSTGRES_DATABASE || 'activepieces').trim(),
    user: (process.env.AP_POSTGRES_USERNAME || 'postgres').trim(),
    password: process.env.AP_POSTGRES_PASSWORD || '',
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
    clientId: () => (process.env.GITHUB_CLIENT_ID || '').trim(),
    clientSecret: () => (process.env.GITHUB_CLIENT_SECRET || '').trim(),
    callbackUrl: () =>
      (process.env.GITHUB_CALLBACK_URL || '').trim() ||
      `${(process.env.AP_FRONTEND_URL || 'https://app.anticeil.com').replace(/\/+$/, '')}/api/v1/connectors/github/callback`,
  },
};
