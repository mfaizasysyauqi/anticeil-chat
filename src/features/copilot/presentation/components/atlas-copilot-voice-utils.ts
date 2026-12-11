import type { VoiceProfileDto } from '@/features/copilot/data/datasources/copilot-api';

export function resolveVoiceMeta(voice: Pick<VoiceProfileDto, 'name' | 'embeddingRef' | 'language'>): {
  gender: 'female' | 'male';
  accent: string;
} {
  const rawRef = String(voice.embeddingRef || '');
  const baseRef = rawRef.startsWith('clone:') ? rawRef.split(':')[1] || '' : rawRef;
  const isMale =
    /^[a-z]m_/i.test(baseRef) ||
    /\b(male|adam|michael|george|daniel)\b/i.test(voice.name || '');

  const prefix = baseRef.slice(0, 2).toLowerCase();
  const accent =
    prefix === 'af' || prefix === 'am'
      ? 'US'
      : prefix === 'bf' || prefix === 'bm'
        ? 'UK'
        : prefix === 'ff'
          ? 'FR'
          : prefix === 'jf'
            ? 'JP'
            : (voice.language || 'EN').toUpperCase();

  return { gender: isMale ? 'male' : 'female', accent };
}

export const DEFAULT_FALLBACK_VOICES: VoiceProfileDto[] = [
  {
    id: 'kokoro_af_heart',
    name: 'Heart (US Clear Female)',
    provider: 'kokoro_preset',
    requiredTier: 'free',
    embeddingRef: 'af_heart',
    ownerUserId: null,
    language: 'en',
    description: 'Default crisp conversational English voice',
    unlocked: true,
  },
  {
    id: 'kokoro_am_adam',
    name: 'Adam (US Confident Male)',
    provider: 'kokoro_preset',
    requiredTier: 'free',
    embeddingRef: 'am_adam',
    ownerUserId: null,
    language: 'en',
    description: 'Clear technical briefing & product pitch voice',
    unlocked: true,
  },
];
