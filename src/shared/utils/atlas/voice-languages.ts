const VOICE_LANGUAGES = [
  { code: 'id', label: 'Bahasa Indonesia' },
  { code: 'en', label: 'English' },
  { code: 'ms', label: 'Bahasa Melayu' },
  { code: 'zh', label: '中文 (Mandarin)' },
  { code: 'ta', label: 'தமிழ் (Tamil)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ar', label: 'العربية (Arab)' },
  { code: 'ja', label: '日本語 (Japanese)' },
  { code: 'ko', label: '한국어 (Korean)' },
  { code: 'tl', label: 'Filipino' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'th', label: 'ไทย (Thai)' },
  { code: 'sw', label: 'Kiswahili' },
  { code: 'ha', label: 'Hausa' },
  { code: 'af', label: 'Afrikaans' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'pt', label: 'Português' },
  { code: 'it', label: 'Italiano' },
  { code: 'de', label: 'Deutsch' },
  { code: 'tr', label: 'Türkçe' },
  { code: 'nl', label: 'Nederlands' },
] as const;

function resolveVoiceLanguageLabel(code?: string | null): string {
  const normalized = String(code || 'en').toLowerCase();
  const match = VOICE_LANGUAGES.find((item) => item.code === normalized);
  return match ? match.label : normalized.toUpperCase();
}

export const voiceLanguages = {
  list: VOICE_LANGUAGES,
  label: resolveVoiceLanguageLabel,
};

export type VoiceLanguageCode = (typeof VOICE_LANGUAGES)[number]['code'];
