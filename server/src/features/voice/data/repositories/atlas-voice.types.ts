import crypto from 'crypto';
import type { FastifyPluginAsync } from 'fastify';
import { env } from '../../../../core/config/env';
import { assertSafeExternalHttpUrl, dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';


export interface AtlasDubEntry {
  id: string;
  userId: string;
  channelId: string;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  speakerName?: string;
  ttsEngine?: string;
  createdAt: string;
}

export interface AtlasInterviewEntry {
  id: string;
  userId: string;
  channelId: string;
  speaker: 'Interviewer' | 'Kandidat';
  question: string;
  answer: string;
  roleTitle?: string;
  createdAt: string;
}

export interface AtlasDubPreferences {
  sourceLang: string;
  targetLang: string;
  autoDubEnabled: boolean;
  autoVadEnabled: boolean;
  broadcastToCall: boolean;
  listenToPeers: boolean;
  ttsEngine: 'browser' | 'openai' | 'elevenlabs';
  elevenLabsKey?: string;
}

export interface AtlasInterviewContext {
  roleTitle: string;
  candidateBio: string;
  speechLang: 'id-ID' | 'en-US';
}

export const DEFAULT_DUB_PREFS: AtlasDubPreferences = {
  sourceLang: 'id',
  targetLang: 'en',
  autoDubEnabled: true,
  autoVadEnabled: false,
  broadcastToCall: true,
  listenToPeers: true,
  ttsEngine: 'browser',
  elevenLabsKey: '',
};

export const DEFAULT_INTERVIEW_CONTEXT: AtlasInterviewContext = {
  roleTitle: '',
  candidateBio: '',
  speechLang: 'id-ID',
};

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
