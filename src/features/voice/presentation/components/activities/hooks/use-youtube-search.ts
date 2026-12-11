import { useState, useEffect, useRef } from 'react';
import { api } from '@/core/network/api';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { YT_CATEGORIES, CURATED_CATEGORY_VIDEOS } from '@/features/voice/presentation/components/activities/hooks/youtube-search-catalog';
import { resolveDirectVideo, searchPipedVideos } from '@/features/voice/presentation/components/activities/hooks/youtube-search-fetchers';

export { YT_CATEGORIES };

export interface UseYouTubeSearchOptions {
  submittedSearchQuery: string;
  ytCategory: string;
  searchTriggerCount: number;
}

export function useYouTubeSearch({
  submittedSearchQuery,
  ytCategory,
  searchTriggerCount,
}: UseYouTubeSearchOptions) {
  const [ytVideos, setYtVideos] = useState<YouTubeVideoItem[]>(() => {
    return CURATED_CATEGORY_VIDEOS[ytCategory] || CURATED_CATEGORY_VIDEOS.semua;
  });
  const [ytIsSearching, setYtIsSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const ytCacheRef = useRef<Map<string, YouTubeVideoItem[]>>(new Map());
  const isLoadingMoreRef = useRef(false);

  useEffect(() => {
    const catObj = YT_CATEGORIES.find((c) => c.id === ytCategory);
    const rawQ = submittedSearchQuery.trim();

    if (rawQ.length === 1) return;

    setPage(1);
    setHasMore(true);

    const cacheKey = rawQ ? `search:${rawQ.toLowerCase()}` : `cat:${ytCategory}`;

    if (ytCacheRef.current.has(cacheKey)) {
      setYtVideos(ytCacheRef.current.get(cacheKey)!);
      setYtIsSearching(false);
      setYtSearchError(null);
      return;
    }

    let isCancelled = false;

    const fetchVideos = async () => {
      setYtIsSearching(true);
      setYtSearchError(null);

      try {
        let items: YouTubeVideoItem[] = [];

        if (rawQ) {
          const direct = await resolveDirectVideo(rawQ);
          if (direct) {
            if (!isCancelled) {
              ytCacheRef.current.set(cacheKey, [direct]);
              setYtVideos([direct]);
              setYtIsSearching(false);
            }
            return;
          }
        }

        if (rawQ) {
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 4500);
            const liveItems = await searchPipedVideos(rawQ, controller.signal);
            clearTimeout(timeoutId);
            if (liveItems.length > 0) {
              items = liveItems;
            }
          } catch {}
        }

        if (rawQ && items.length === 0) {
          const qTokens = rawQ.toLowerCase().split(/\s+/).filter(Boolean);
          const allCurated = Object.values(CURATED_CATEGORY_VIDEOS)
            .flat()
            .filter((v, idx, arr) => arr.findIndex((x) => x.id === v.id) === idx);

          const matched = allCurated.filter((v) => {
            const title = v.title.toLowerCase();
            const channel = v.channel.toLowerCase();
            return qTokens.some((tok) => title.includes(tok) || channel.includes(tok));
          });

          if (matched.length > 0) {
            items = matched;
          }
        }

        if (items.length === 0) {
          try {
            const endpoint = rawQ
              ? `/v1/community/youtube/search?q=${encodeURIComponent(rawQ)}`
              : `/v1/community/youtube/search?category=${encodeURIComponent(catObj?.q || ytCategory || '')}`;
            const backendRes = await api.get<{ items: any[] }>(endpoint);
            if (Array.isArray(backendRes?.items) && backendRes.items.length > 0) {
              items = backendRes.items;
            }
          } catch {}
        }

        if (items.length === 0) {
          const baseList = CURATED_CATEGORY_VIDEOS[ytCategory] || CURATED_CATEGORY_VIDEOS.semua;
          items = baseList;
          if (rawQ) {
            setYtSearchError(`Tidak ada hasil untuk "${rawQ}". Menampilkan rekomendasi video populer.`);
          }
        }

        if (!isCancelled) {
          ytCacheRef.current.set(cacheKey, items);
          setYtVideos(items);
        }
      } catch {
        if (!isCancelled) {
          const fallback = CURATED_CATEGORY_VIDEOS[ytCategory] || CURATED_CATEGORY_VIDEOS.semua;
          setYtVideos(fallback);
        }
      } finally {
        if (!isCancelled) {
          setYtIsSearching(false);
        }
      }
    };

    fetchVideos();

    return () => {
      isCancelled = true;
    };
  }, [submittedSearchQuery, ytCategory, searchTriggerCount]);

  const loadMore = async () => {
    if (ytIsSearching || isLoadingMoreRef.current || !hasMore) return;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    const nextPage = page + 1;
    const rawQ = submittedSearchQuery.trim();
    const catObj = YT_CATEGORIES.find((c) => c.id === ytCategory);

    try {
      let nextItems: YouTubeVideoItem[] = [];

      try {
        const endpoint = rawQ
          ? `/v1/community/youtube/search?q=${encodeURIComponent(rawQ)}&page=${nextPage}`
          : `/v1/community/youtube/search?category=${encodeURIComponent(catObj?.q || ytCategory || '')}&page=${nextPage}`;
        const backendRes = await api.get<{ items: any[]; hasMore?: boolean }>(endpoint);
        if (Array.isArray(backendRes?.items) && backendRes.items.length > 0) {
          nextItems = backendRes.items;
        }
      } catch {}

      if (nextItems.length === 0) {
        const DISCOVERY_FALLBACK = [
          'trending music',
          'gaming highlights',
          'lofi beats',
          'indonesian music',
          'tech review',
          'anime ost',
        ];
        const fallbackQ = rawQ
          ? `${rawQ} ${['official', 'live', 'mix', 'full'][nextPage % 4]}`
          : DISCOVERY_FALLBACK[(nextPage - 2) % DISCOVERY_FALLBACK.length];
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 4500);
          const pipedItems = await searchPipedVideos(fallbackQ, controller.signal);
          clearTimeout(timeoutId);
          if (pipedItems.length > 0) {
            nextItems = pipedItems;
          }
        } catch {}
      }

      if (nextItems.length === 0) {
        const allCurated = Object.values(CURATED_CATEGORY_VIDEOS).flat();
        nextItems = allCurated;
      }

      setYtVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        const uniqueNew = nextItems.filter((v) => v && v.id && !seen.has(v.id));
        if (uniqueNew.length === 0) {
          setHasMore(false);
          return prev;
        }
        if (nextPage >= 10) setHasMore(false);
        return [...prev, ...uniqueNew];
      });
      setPage(nextPage);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
  };

  return {
    ytVideos,
    setYtVideos,
    ytIsSearching,
    ytSearchError,
    isLoadingMore,
    hasMore,
    loadMore,
  };
}
