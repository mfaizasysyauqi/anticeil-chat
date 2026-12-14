import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AtlasMemory, AtlasMemoryUsage } from '@/shared/contracts/atlas-agent/index';
import {
  atlasMemoryApi,
  type AtlasMemoryListResponse,
} from '@/shared/api/atlas-agent/atlas-memory-api';

const CACHE_KEY = 'anticeil_atlas_memories_cache_v1';

const EMPTY_USAGE: AtlasMemoryUsage = { count: 0, tokens: 0, maxItems: 25, maxTokens: 8000 };

interface CachedMemoryState {
  memories: AtlasMemory[];
  usage: AtlasMemoryUsage;
  planId: string;
  planName: string;
  maxContentChars: number;
}

const EMPTY_STATE: CachedMemoryState = {
  memories: [],
  usage: EMPTY_USAGE,
  planId: 'free',
  planName: 'Anticeil Free Tier',
  maxContentChars: 600,
};

export interface AtlasMemoryState extends CachedMemoryState {
  canCreate: boolean;
  isLoading: boolean;
  error: string | null;
  createMemory: (content: string) => Promise<boolean>;
  updateMemory: (id: string, patch: { content?: string; pinned?: boolean }) => Promise<boolean>;
  deleteMemory: (id: string) => Promise<boolean>;
  togglePin: (id: string) => Promise<boolean>;
  refresh: () => Promise<void>;
}

function readCache(): CachedMemoryState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedMemoryState>;
    if (!Array.isArray(parsed.memories) || !parsed.usage) return null;
    return { ...EMPTY_STATE, ...parsed } as CachedMemoryState;
  } catch {
    return null;
  }
}

function writeCache(state: CachedMemoryState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  } catch {}
}

export function useAtlasMemory(): AtlasMemoryState {
  const cached = useMemo(readCache, []);
  const [state, setState] = useState<CachedMemoryState>(cached ?? EMPTY_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((response: AtlasMemoryListResponse) => {
    const next: CachedMemoryState = {
      memories: Array.isArray(response.memories) ? response.memories : [],
      usage: response.usage || EMPTY_USAGE,
      planId: response.planId || 'free',
      planName: response.planName || 'Anticeil Free Tier',
      maxContentChars: response.maxContentChars || 600,
    };
    setState(next);
    writeCache(next);
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      apply(await atlasMemoryApi.list());
      setError(null);
    } catch {
      setError('Gagal memuat memori');
    } finally {
      setIsLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<AtlasMemoryListResponse>) => {
      try {
        apply(await action());
        setError(null);
        return true;
      } catch {
        setError('Gagal menyimpan memori');
        return false;
      }
    },
    [apply],
  );

  const createMemory = useCallback((content: string) => run(() => atlasMemoryApi.create(content)), [run]);

  const updateMemory = useCallback(
    (id: string, patch: { content?: string; pinned?: boolean }) =>
      run(() => atlasMemoryApi.update(id, patch)),
    [run],
  );

  const deleteMemory = useCallback((id: string) => run(() => atlasMemoryApi.remove(id)), [run]);

  const togglePin = useCallback(
    (id: string) => {
      const memory = state.memories.find((item) => item.id === id);
      return updateMemory(id, { pinned: !memory?.pinned });
    },
    [state.memories, updateMemory],
  );

  const canCreate =
    state.usage.count < state.usage.maxItems && state.usage.tokens < state.usage.maxTokens;

  return {
    ...state,
    canCreate,
    isLoading,
    error,
    createMemory,
    updateMemory,
    deleteMemory,
    togglePin,
    refresh,
  };
}
