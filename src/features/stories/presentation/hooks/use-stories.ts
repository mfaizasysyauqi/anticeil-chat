import { useMemo, useSyncExternalStore } from 'react';
import { storiesFeed } from '@/features/stories/presentation/runtime/stories-feed';
import type { StoryGroup, StoryItem } from '@/features/stories/domain/entities/story';

const noopSubscribe = () => () => {};

export function useStories(enabled = true) {
  const subscribe = enabled ? storiesFeed.subscribe : noopSubscribe;
  const stories = useSyncExternalStore(subscribe, storiesFeed.getStories);
  const isLoading = useSyncExternalStore(subscribe, storiesFeed.getIsLoading);

  const groups = useMemo<StoryGroup[]>(() => {
    const byUser = new Map<string, StoryItem[]>();
    for (const story of stories) {
      const list = byUser.get(story.userId) ?? [];
      list.push(story);
      byUser.set(story.userId, list);
    }
    return Array.from(byUser.entries())
      .map(([userId, items]) => ({
        userId,
        stories: items,
        hasUnseen: items.some((story) => !story.viewed),
      }))
      .sort((a, b) => Number(b.hasUnseen) - Number(a.hasUnseen));
  }, [stories]);

  return {
    stories,
    groups,
    isLoading,
    reload: storiesFeed.reload,
    create: storiesFeed.create,
    update: storiesFeed.update,
    remove: storiesFeed.remove,
    markViewed: storiesFeed.markViewed,
    toggleReaction: storiesFeed.toggleReaction,
  };
}
