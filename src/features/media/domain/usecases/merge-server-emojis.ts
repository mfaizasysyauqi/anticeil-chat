import type { DiscordEmoji } from '@/features/chat/domain/entities/anticeil-media-data';

interface MergeServerEmojisParams {
  activeEmojis: DiscordEmoji[];
  usableEmojis: DiscordEmoji[];
  canCrossColony: boolean;
}

export function mergeServerEmojis({
  activeEmojis,
  usableEmojis,
  canCrossColony,
}: MergeServerEmojisParams): DiscordEmoji[] {
  const activeList = activeEmojis || [];
  if (!canCrossColony) return activeList;
  const seenIds = new Set(activeList.map((emoji) => emoji.id || emoji.code));
  return [
    ...activeList,
    ...usableEmojis.filter((emoji) => !seenIds.has(emoji.id || emoji.code)),
  ];
}
