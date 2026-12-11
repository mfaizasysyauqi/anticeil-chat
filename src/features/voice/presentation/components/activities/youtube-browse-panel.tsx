import React from 'react';
import { Flame, Loader2 } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { YouTubeVideoCard } from '@/features/voice/presentation/components/activities/youtube-video-card';

interface YouTubeBrowsePanelProps {
  className: string;
  header: React.ReactNode;
  heading: React.ReactNode;
  ytIsSearching: boolean;
  ytSearchError: string | null;
  ytVideos: YouTubeVideoItem[];
  activeVideoId: string | null;
  ytPlaylist: YouTubeVideoItem[];
  onSelectVideo: (video: YouTubeVideoItem) => void;
  onAddToQueue: (e: React.MouseEvent, video: YouTubeVideoItem) => void;
  isLoadingMore: boolean;
  loadMoreSentinelRef: React.MutableRefObject<HTMLDivElement | null>;
  sentinelClassName: string;
}

export function YouTubeBrowsePanel({
  className,
  header,
  heading,
  ytIsSearching,
  ytSearchError,
  ytVideos,
  activeVideoId,
  ytPlaylist,
  onSelectVideo,
  onAddToQueue,
  isLoadingMore,
  loadMoreSentinelRef,
  sentinelClassName,
}: YouTubeBrowsePanelProps) {
  const { t } = useTranslation();

  return (
    <div className={className}>
      {header}

      <div className="flex items-center gap-2 text-foreground font-bold text-sm shrink-0">
        <Flame className="w-4 h-4 text-accent-orange-text fill-accent-orange" />
        <span>{heading}</span>
      </div>

      {ytIsSearching && (
        <div className="py-8 flex items-center justify-center text-xs text-muted-foreground">
          {t('Memuat video YouTube...')}
        </div>
      )}

      {ytSearchError && (
        <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          {ytSearchError}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pb-4">
        {ytVideos.map((video) => (
          <YouTubeVideoCard
            key={video.id}
            video={video}
            isQueuedOrPlaying={activeVideoId === video.id || ytPlaylist.some((p) => p.id === video.id)}
            onSelectVideo={onSelectVideo}
            onAddToQueue={onAddToQueue}
          />
        ))}
      </div>
      <div ref={loadMoreSentinelRef} className={sentinelClassName}>
        {isLoadingMore && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            <span>{t('Memuat video lainnya...')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
