import type { VoiceProfileDto } from '../entities/index';

export function resolveVoiceMeta(
  voice: Pick<VoiceProfileDto, 'name' | 'embeddingRef' | 'language'>,
): {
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
