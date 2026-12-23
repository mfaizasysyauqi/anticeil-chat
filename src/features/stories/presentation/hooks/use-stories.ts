import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSocket } from '@/core/providers/socket-provider';
import { storiesApi } from '@/features/stories/data/services/stories-api';
import type {
  StoryCreatePayload,
  StoryGroup,
  StoryItem,
  StoryPrivacy,
} from '@/features/stories/domain/entities/story';

export function useStories(enabled = true) {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(enabled);
  const hasLoadedRef = useRef(false);

  const load = useCallback(async (silent = false) => {
    if (!enabled) return;
    if (!silent || !hasLoadedRef.current) setIsLoading(true);
    try {
      setStories(await storiesApi.list());
      hasLoadedRef.current = true;
    } catch {
      setStories([]);
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void load();
    if (!enabled) return;

    const timer = window.setInterval(() => void load(true), 60_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load(true);
    };

    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, enabled]);

  useEffect(() => {
    if (!enabled) return;
    const socket = getSocket();
    if (!socket) return;

    let timer: number | null = null;
    const onStoryUpdated = () => {
      if (timer !== null) return;
      timer = window.setTimeout(() => {
        timer = null;
        void load(true);
      }, 400);
    };

    socket.on('STORY_UPDATED', onStoryUpdated);
    return () => {
      socket.off('STORY_UPDATED', onStoryUpdated);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [load, enabled]);

  const create = useCallback(async (payload: StoryCreatePayload) => {
    const story = await storiesApi.create(payload);
    setStories((prev) => [story, ...prev]);
    return story;
  }, []);

  const remove = useCallback(async (id: string) => {
    await storiesApi.remove(id);
    setStories((prev) => prev.filter((story) => story.id !== id));
  }, []);

  const update = useCallback(
    async (id: string, payload: { caption?: string; privacy?: StoryPrivacy }) => {
      const story = await storiesApi.update(id, payload);
      setStories((prev) => prev.map((item) => (item.id === id ? story : item)));
    },
    [],
  );

  const markViewed = useCallback((id: string) => {
    setStories((prev) =>
      prev.map((story) => (story.id === id ? { ...story, viewed: true } : story)),
    );
    void storiesApi.markViewed(id).catch(() => {});
  }, []);

  const toggleReaction = useCallback(
    async (id: string, emoji: string, mine: boolean) => {
      setStories((prev) =>
        prev.map((story) => {
          if (story.id !== id) return story;
          const reactions = [...(story.reactions ?? [])];
          const index = reactions.findIndex((reaction) => reaction.emoji === emoji);

          if (mine) {
            if (index < 0) return story;
            const next = { ...reactions[index], count: reactions[index].count - 1, mine: false };
            if (next.count <= 0) reactions.splice(index, 1);
            else reactions[index] = next;
          } else if (index >= 0) {
            reactions[index] = { ...reactions[index], count: reactions[index].count + 1, mine: true };
          } else {
            reactions.push({ emoji, count: 1, mine: true });
          }

          return { ...story, reactions };
        }),
      );

      try {
        if (mine) {
          await storiesApi.unreact(id, emoji);
        } else {
          await storiesApi.react(id, emoji);
        }
      } catch {
        void load();
      }
    },
    [load],
  );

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
    reload: load,
    create,
    update,
    remove,
    markViewed,
    toggleReaction,
  };
}
