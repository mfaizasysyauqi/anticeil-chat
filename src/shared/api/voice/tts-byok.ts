import { byokFetch, isRecord, readJsonError } from '@/shared/api/atlas-agent/byok-http';

export type TtsByokProviderId = 'kokoro' | 'google' | 'microsoft';

export interface TtsByokConfig {
  provider: TtsByokProviderId;
  languageCode: string;
  googleKey: string;
  googleVoice: string;
  googleBaseUrl: string;
  microsoftKey: string;
  microsoftRegion: string;
  microsoftVoice: string;
  microsoftBaseUrl: string;
}

export interface TtsByokResult {
  dataUrl: string;
  mimeType: string;
  provider: TtsByokProviderId;
}

const STORAGE_KEY = 'anticeil_tts_byok_v1';
const CHANGE_EVENT = 'anticeil_tts_byok_changed';
const VOICE_ID = 'byok_tts';

const DEFAULT_CONFIG: TtsByokConfig = {
  provider: 'kokoro',
  languageCode: 'id-ID',
  googleKey: '',
  googleVoice: 'id-ID-Standard-A',
  googleBaseUrl: '',
  microsoftKey: '',
  microsoftRegion: 'southeastasia',
  microsoftVoice: 'id-ID-GadisNeural',
  microsoftBaseUrl: '',
};

export const TTS_DEFAULT_BASE_URLS = {
  google: 'https://texttospeech.googleapis.com',
  microsoft: 'https://{region}.tts.speech.microsoft.com',
} as const;

const PROVIDERS = [
  { id: 'kokoro', name: 'Kokoro (default Anticeil)' },
  { id: 'google', name: 'Google Cloud TTS' },
  { id: 'microsoft', name: 'Microsoft Azure Speech' },
] as const;

function isProviderId(value: string): value is TtsByokProviderId {
  return PROVIDERS.some((provider) => provider.id === value);
}

function read(): TtsByokConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<TtsByokConfig>;
    const text = (value: unknown, fallback: string) => (typeof value === 'string' ? value : fallback);
    return {
      provider:
        typeof parsed.provider === 'string' && isProviderId(parsed.provider)
          ? parsed.provider
          : DEFAULT_CONFIG.provider,
      languageCode: text(parsed.languageCode, DEFAULT_CONFIG.languageCode),
      googleKey: text(parsed.googleKey, ''),
      googleVoice: text(parsed.googleVoice, DEFAULT_CONFIG.googleVoice),
      googleBaseUrl: text(parsed.googleBaseUrl, ''),
      microsoftKey: text(parsed.microsoftKey, ''),
      microsoftRegion: text(parsed.microsoftRegion, DEFAULT_CONFIG.microsoftRegion),
      microsoftVoice: text(parsed.microsoftVoice, DEFAULT_CONFIG.microsoftVoice),
      microsoftBaseUrl: text(parsed.microsoftBaseUrl, ''),
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function save(config: TtsByokConfig): TtsByokConfig {
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
    } catch {}
  }
  return config;
}

function clearKeys(): TtsByokConfig {
  return save({ ...read(), provider: 'kokoro', googleKey: '', microsoftKey: '' });
}

function isConfigured(config: TtsByokConfig = read()): boolean {
  if (config.provider === 'google') return config.googleKey.trim() !== '';
  if (config.provider === 'microsoft') {
    return config.microsoftKey.trim() !== '' && config.microsoftRegion.trim() !== '';
  }
  return false;
}

function activeVoiceLabel(config: TtsByokConfig = read()): string {
  if (config.provider === 'google') {
    return `Google TTS · ${config.googleVoice.trim() || config.languageCode}`;
  }
  if (config.provider === 'microsoft') {
    return `Microsoft TTS · ${config.microsoftVoice.trim() || config.languageCode}`;
  }
  return 'Kokoro';
}

function previewIdentity(config: TtsByokConfig = read()): string {
  const voice = config.provider === 'google' ? config.googleVoice : config.microsoftVoice;
  return `byok:${config.provider}:${voice}:${config.languageCode}`;
}

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (char) => {
    switch (char) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case "'":
        return '&apos;';
      default:
        return '&quot;';
    }
  });
}

async function requestProvider(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: string },
  label: string,
) {
  try {
    return await byokFetch(url, init);
  } catch (error) {
    const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
    throw new Error(`Gagal menghubungi ${label}${detail}.`);
  }
}

async function synthesizeGoogle(text: string, config: TtsByokConfig): Promise<TtsByokResult> {
  const languageCode = config.languageCode.trim() || 'id-ID';
  const voiceName = config.googleVoice.trim();
  const base = (config.googleBaseUrl.trim() || TTS_DEFAULT_BASE_URLS.google).replace(/\/+$/, '');
  const res = await requestProvider(
    `${base}/v1/text:synthesize?key=${encodeURIComponent(config.googleKey.trim())}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        input: { text },
        voice: { languageCode, ...(voiceName ? { name: voiceName } : {}) },
        audioConfig: { audioEncoding: 'MP3' },
      }),
    },
    'Google TTS',
  );
  const payload = await res.json();
  if (!res.ok) {
    throw new Error(readJsonError(payload) || `Google TTS gagal (HTTP ${res.status}).`);
  }
  const audio =
    isRecord(payload) && typeof payload.audioContent === 'string' ? payload.audioContent : '';
  if (!audio) throw new Error('Google TTS tidak mengembalikan audio.');
  return { dataUrl: `data:audio/mpeg;base64,${audio}`, mimeType: 'audio/mpeg', provider: 'google' };
}

async function synthesizeMicrosoft(text: string, config: TtsByokConfig): Promise<TtsByokResult> {
  const region = config.microsoftRegion.trim();
  if (!region) throw new Error('Region Azure Speech belum diisi.');
  const languageCode = config.languageCode.trim() || 'id-ID';
  const voice = config.microsoftVoice.trim() || 'id-ID-GadisNeural';
  const ssml = `<speak version="1.0" xml:lang="${languageCode}"><voice name="${voice}">${escapeXml(
    text,
  )}</voice></speak>`;

  const base = (
    config.microsoftBaseUrl.trim() || `https://${region}.tts.speech.microsoft.com`
  ).replace(/\/+$/, '');

  const res = await requestProvider(
    `${base}/cognitiveservices/v1`,
    {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': config.microsoftKey.trim(),
        'content-type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'user-agent': 'Anticeil',
      },
      body: ssml,
    },
    'Microsoft TTS',
  );
  if (!res.ok) {
    const detail = (await res.text()).trim();
    throw new Error(detail || `Microsoft TTS gagal (HTTP ${res.status}).`);
  }
  const audio = await res.base64();
  if (!audio) throw new Error('Microsoft TTS tidak mengembalikan audio.');
  return {
    dataUrl: `data:audio/mpeg;base64,${audio}`,
    mimeType: 'audio/mpeg',
    provider: 'microsoft',
  };
}

async function synthesize(
  text: string,
  options: { config?: TtsByokConfig } = {},
): Promise<TtsByokResult | null> {
  const config = options.config ?? read();
  const trimmed = text.trim();
  if (!trimmed || !isConfigured(config)) return null;
  if (config.provider === 'google') return synthesizeGoogle(trimmed, config);
  if (config.provider === 'microsoft') return synthesizeMicrosoft(trimmed, config);
  return null;
}

export const ttsByok = {
  CHANGE_EVENT,
  PROVIDERS,
  DEFAULT_CONFIG,
  DEFAULT_BASE_URLS: TTS_DEFAULT_BASE_URLS,
  VOICE_ID,
  read,
  save,
  clearKeys,
  isConfigured,
  activeVoiceLabel,
  previewIdentity,
  synthesize,
};
