import { useSyncExternalStore } from 'react';
import type { OverlayMediaFrame } from '@/shared/contracts/overlay/overlay';

export interface CallMediaEntry {
  id: string;
  userId?: string;
  userName?: string;
  channelId?: string;
  kind: 'camera' | 'screen';
  stream: MediaStream;
  isLocal: boolean;
}

export interface CallMediaFrame extends OverlayMediaFrame {
  receivedAt: number;
}

const FRAME_TTL_MS = 3000;

let entries: CallMediaEntry[] = [];
let frames: CallMediaFrame[] = [];
const listeners = new Set<() => void>();
const frameListeners = new Set<() => void>();
const EMPTY: CallMediaEntry[] = [];
const EMPTY_FRAMES: CallMediaFrame[] = [];

function emitChange(): void {
  for (const listener of listeners) listener();
}

function emitFramesChange(): void {
  for (const listener of frameListeners) listener();
}

export const callMediaRegistry = {
  publish(next: CallMediaEntry[]): void {
    entries = next;
    emitChange();
  },
  clear(): void {
    if (entries.length === 0) return;
    entries = EMPTY;
    emitChange();
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  getSnapshot(): CallMediaEntry[] {
    return entries;
  },
  getServerSnapshot(): CallMediaEntry[] {
    return EMPTY;
  },
};

export const callMediaFrameRegistry = {
  publish(frame: OverlayMediaFrame): void {
    const now = Date.now();
    const next = frames.filter(
      (current) => current.id !== frame.id && now - current.receivedAt < FRAME_TTL_MS,
    );
    next.push({ ...frame, receivedAt: now });
    frames = next;
    emitFramesChange();
  },
  clear(): void {
    if (frames.length === 0) return;
    frames = EMPTY_FRAMES;
    emitFramesChange();
  },
  subscribe(listener: () => void): () => void {
    frameListeners.add(listener);
    return () => {
      frameListeners.delete(listener);
    };
  },
  getSnapshot(): CallMediaFrame[] {
    return frames;
  },
  getServerSnapshot(): CallMediaFrame[] {
    return EMPTY_FRAMES;
  },
};

export function useCallMediaEntries(): CallMediaEntry[] {
  return useSyncExternalStore(
    callMediaRegistry.subscribe,
    callMediaRegistry.getSnapshot,
    callMediaRegistry.getServerSnapshot,
  );
}

export function useCallMediaFrames(): CallMediaFrame[] {
  return useSyncExternalStore(
    callMediaFrameRegistry.subscribe,
    callMediaFrameRegistry.getSnapshot,
    callMediaFrameRegistry.getServerSnapshot,
  );
}

if (import.meta.env?.DEV && typeof window !== 'undefined') {
  const scope = window as unknown as {
    __anticeilCallMediaRegistry?: typeof callMediaRegistry;
    __anticeilCallMediaFrameRegistry?: typeof callMediaFrameRegistry;
  };
  scope.__anticeilCallMediaRegistry = callMediaRegistry;
  scope.__anticeilCallMediaFrameRegistry = callMediaFrameRegistry;
}
