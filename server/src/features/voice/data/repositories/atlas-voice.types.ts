export type {
  AtlasDubEntry,
  AtlasInterviewEntry,
  AtlasDubPreferences,
  AtlasInterviewContext,
} from '../../domain/entities/atlas-voice.entities';
export {
  DEFAULT_DUB_PREFS,
  DEFAULT_INTERVIEW_CONTEXT,
} from '../../domain/entities/atlas-voice.entities';

export const DEFAULT_ELEVENLABS_VOICE_ID = '21m00Tcm4TlvDq8ikWAM';

export const LANG_LABELS: Record<string, string> = {
  id: 'Bahasa Indonesia',
  en: 'English',
  ja: 'Japanese (日本語)',
  ko: 'Korean (한국어)',
  zh: 'Mandarin Chinese (中文)',
  ar: 'Arabic (العربية)',
  es: 'Spanish (Español)',
  fr: 'French (Français)',
  de: 'German (Deutsch)',
};

export const BCP47_MAP: Record<string, string> = {
  id: 'id-ID',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  ar: 'ar-SA',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
};

export class HttpUpstreamError extends Error {
  statusCode: number;
  code: string;
  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}
