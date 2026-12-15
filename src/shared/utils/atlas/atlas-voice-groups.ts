import { resolveVoiceMeta } from '@/shared/contracts/copilot/resolve-voice-meta';
import type { CopilotPlanTier, VoiceProfileDto } from '@/shared/contracts/copilot/index';

const TIER_ORDER: Record<CopilotPlanTier, number> = {
  free: 0,
  pollen: 1,
  nectar: 2,
  royal: 3,
};

function byTierThenName(a: VoiceProfileDto, b: VoiceProfileDto): number {
  const tierDelta = TIER_ORDER[a.requiredTier] - TIER_ORDER[b.requiredTier];
  if (tierDelta !== 0) return tierDelta;
  return a.name.localeCompare(b.name);
}

function groupAtlasVoices({
  voices,
  userId,
}: {
  voices: VoiceProfileDto[];
  userId: string | null;
}): AtlasVoiceGroup[] {
  const buckets: Record<AtlasVoiceGroupId, VoiceProfileDto[]> = {
    preset: [],
    mine: [],
    community: [],
  };

  for (const voice of voices) {
    if (voice.provider === 'kokoro_preset' || voice.provider === 'byok_tts') {
      buckets.preset.push(voice);
    } else if (userId && voice.ownerUserId === userId) {
      buckets.mine.push(voice);
    } else {
      buckets.community.push(voice);
    }
  }

  return (['preset', 'mine', 'community'] as const).map((id) => ({
    id,
    voices: [...buckets[id]].sort(byTierThenName),
  }));
}

function filterAtlasVoiceGroup({
  group,
  filter,
  query,
}: {
  group: AtlasVoiceGroup;
  filter: AtlasVoiceFilter;
  query: string;
}): VoiceProfileDto[] {
  if (filter !== 'all' && filter !== group.id) return [];
  const normalized = query.trim().toLowerCase();
  if (!normalized) return group.voices;
  return group.voices.filter((voice) => {
    const meta = resolveVoiceMeta(voice);
    return (
      voice.name.toLowerCase().includes(normalized) ||
      (voice.description || '').toLowerCase().includes(normalized) ||
      meta.accent.toLowerCase().includes(normalized)
    );
  });
}

export const atlasVoiceGroups = {
  groupAtlasVoices,
  filterAtlasVoiceGroup,
};

export type AtlasVoiceGroupId = 'preset' | 'mine' | 'community';

export type AtlasVoiceFilter = 'all' | AtlasVoiceGroupId;

export interface AtlasVoiceGroup {
  id: AtlasVoiceGroupId;
  voices: VoiceProfileDto[];
}
