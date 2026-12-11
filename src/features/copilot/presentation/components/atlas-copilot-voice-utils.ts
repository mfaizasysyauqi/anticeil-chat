import type { VoiceProfileDto } from '@/features/copilot/domain/entities/index';

export { resolveVoiceMeta } from '@/features/copilot/domain/usecases/resolve-voice-meta';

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
