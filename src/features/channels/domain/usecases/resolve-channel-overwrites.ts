import type { ChannelPermissionOverwrite } from '@/features/chat/domain/entities/chat-types';

interface ResolveChannelOverwritesParams {
  isAnnouncement: boolean;
  isPrivate?: boolean;
  customOverwrites: ChannelPermissionOverwrite[];
}

function resolveChannelOverwrites({
  isAnnouncement,
  isPrivate,
  customOverwrites,
}: ResolveChannelOverwritesParams): ChannelPermissionOverwrite[] {
  if (customOverwrites.length > 0) return customOverwrites;
  if (!isAnnouncement) return [];
  return [
    {
      id: '@everyone',
      type: 'role',
      name: '@everyone',
      allow: isPrivate ? [] : ['VIEW_CHANNEL'],
      deny: isPrivate ? ['VIEW_CHANNEL', 'SEND_MESSAGES'] : ['SEND_MESSAGES'],
    },
  ];
}

export { resolveChannelOverwrites };
export type { ResolveChannelOverwritesParams };
