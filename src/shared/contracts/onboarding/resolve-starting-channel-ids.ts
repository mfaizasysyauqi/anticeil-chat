import type { ColonyChannel } from '@/core/types';

interface ResolveStartingChannelIdsParams {
  defaultChannelIds?: string[];
  channels: ColonyChannel[];
}

export function resolveStartingChannelIds({
  defaultChannelIds,
  channels,
}: ResolveStartingChannelIdsParams): string[] {
  return defaultChannelIds || channels.slice(0, 3).map((channel) => channel.id);
}
