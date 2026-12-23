import { getSocket } from '@/core/providers/socket-provider';
import { storiesApi } from '@/features/stories/data/services/stories-api';
import type {
  StoryCreatePayload,
  StoryItem,
  StoryPrivacy,
} from '@/features/stories/domain/entities/story';

const POLL_MS = 60_000;

let stories: StoryItem[] = [];
let isLoading = true;
let started = false;
let socketBound = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

async function load(silent = false): Promise<void> {
  if (!silent) {
    isLoading = true;
    emit();
  }

  try {
    stories = await storiesApi.list();
  } catch {
    stories = [];
  } finally {
    isLoading = false;
    emit();
  }
}

function bindSocket(): void {
  if (socketBound) return;
  const socket = getSocket();
  if (!socket) return;

  socketBound = true;
  let timer: number | null = null;

  socket.on('STORY_UPDATED', () => {
    if (timer !== null) return;
    timer = window.setTimeout(() => {
      timer = null;
      void load(true);
    }, 400);
  });
}

function start(): void {
  if (started || typeof window === 'undefined') return;
  started = true;

  void load();
  window.setInterval(() => void load(true), POLL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void load(true);
  });
  bindSocket();
}

export const storiesFeed = {
  subscribe(listener: () => void): () => void {
    start();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getStories(): StoryItem[] {
    return stories;
  },

  getIsLoading(): boolean {
    return isLoading;
  },

  reload(): void {
    void load(true);
  },

  async create(payload: StoryCreatePayload): Promise<StoryItem> {
    const story = await storiesApi.create(payload);
    stories = [story, ...stories];
    emit();
    return story;
  },

  async update(
    id: string,
    payload: { caption?: string; privacy?: StoryPrivacy },
  ): Promise<void> {
    const story = await storiesApi.update(id, payload);
    stories = stories.map((entry) => (entry.id === id ? story : entry));
    emit();
  },

  async remove(id: string): Promise<void> {
    await storiesApi.remove(id);
    stories = stories.filter((entry) => entry.id !== id);
    emit();
  },

  markViewed(id: string): void {
    stories = stories.map((story) => (story.id === id ? { ...story, viewed: true } : story));
    emit();
    void storiesApi.markViewed(id).catch(() => {});
  },

  async toggleReaction(id: string, emoji: string, mine: boolean): Promise<void> {
    stories = stories.map((story) => {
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
    });
    emit();

    try {
      if (mine) {
        await storiesApi.unreact(id, emoji);
      } else {
        await storiesApi.react(id, emoji);
      }
    } catch {
      await load(true);
    }
  },
};
