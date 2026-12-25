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
let generation = 0;
let pollTimer: number | null = null;
let debounceTimer: number | null = null;
let visibilityHandler: (() => void) | null = null;
let socketHandler: (() => void) | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

async function load(silent = false): Promise<void> {
  const current = generation;
  if (!silent) {
    isLoading = true;
    emit();
  }

  try {
    const next = await storiesApi.list();
    if (current !== generation) return;
    stories = next;
  } catch {
    if (current !== generation) return;
    stories = [];
  } finally {
    if (current === generation) {
      isLoading = false;
      emit();
    }
  }
}

function bindSocket(): void {
  if (socketHandler) return;

  socketHandler = () => {
    if (debounceTimer !== null) return;
    debounceTimer = window.setTimeout(() => {
      debounceTimer = null;
      void load(true);
    }, 400);
  };
  getSocket().on('STORY_UPDATED', socketHandler);
}

function start(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  generation += 1;

  void load();
  pollTimer = window.setInterval(() => void load(true), POLL_MS);
  visibilityHandler = () => {
    if (document.visibilityState === 'visible') void load(true);
  };
  document.addEventListener('visibilitychange', visibilityHandler);
  bindSocket();
}

function stop(): void {
  if (!started) return;
  started = false;
  generation += 1;

  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
  if (debounceTimer !== null) {
    window.clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
  if (socketHandler) {
    getSocket().off('STORY_UPDATED', socketHandler);
    socketHandler = null;
  }

  stories = [];
  isLoading = true;
}

export const storiesFeed = {
  subscribe(listener: () => void): () => void {
    start();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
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
