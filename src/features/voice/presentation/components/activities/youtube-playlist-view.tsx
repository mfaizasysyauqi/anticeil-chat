import React from 'react';
import { Play } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { useTranslation } from '@/core/i18n/index';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { useYouTubePlaylistDrag } from '@/features/voice/presentation/components/activities/youtube-playlist-drag';
import { FALLBACK_THUMBNAIL, YouTubePlaylistItem } from '@/features/voice/presentation/components/activities/youtube-playlist-item';

export interface YouTubePlaylistViewProps {
  playlist: YouTubeVideoItem[];
  activeVideoId: string | null;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  ytVideos: YouTubeVideoItem[];
  canEdit: boolean;
  onPlayVideo: (video: YouTubeVideoItem) => void;
  onReorderPlaylist?: (newPlaylist: YouTubeVideoItem[]) => void;
  onRemoveItem?: (index: number, video: YouTubeVideoItem) => void;
  onPlayNext?: (index: number, video: YouTubeVideoItem) => void;
}

export const YouTubePlaylistView: React.FC<YouTubePlaylistViewProps> = ({
  playlist,
  activeVideoId,
  currentUserName,
  currentUser,
  participants = [],
  ytVideos,
  canEdit,
  onPlayVideo,
  onReorderPlaylist,
  onRemoveItem,
  onPlayNext,
}) => {
  const { t } = useTranslation();
  const drag = useYouTubePlaylistDrag({ canEdit, playlist, onReorderPlaylist });

  if (playlist.length === 0) {
    return (
      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-card border border-border">
        <Play className="w-3.5 h-3.5 fill-current text-foreground shrink-0 ml-1" />
        <div className="relative w-24 aspect-video rounded-lg overflow-hidden shrink-0 bg-scrim">
          <img
            src={`https://i.ytimg.com/vi/${activeVideoId}/hqdefault.jpg`}
            alt={t('Playing')}
            className="w-full h-full object-cover"
            onError={(e) => {
              const target = e.currentTarget;
              if (!target.dataset.triedFallback) {
                target.dataset.triedFallback = '1';
                target.src = FALLBACK_THUMBNAIL;
              }
            }}
          />
          <span className="absolute inset-0 bg-scrim/60 flex items-center justify-center text-xss font-bold text-scrim-foreground tracking-wide">
            {t('Playing')}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">
            {ytVideos.find((v) => v.id === activeVideoId)?.title || t('Now Playing')}
          </p>
          <p className="text-2xs text-muted-foreground truncate">
            {ytVideos.find((v) => v.id === activeVideoId)?.channel || 'YouTube'}
          </p>
          <div className="flex items-center gap-1.5 mt-1.5">
            <CommunityAvatar
              name={currentUserName}
              imageUrl={currentUser?.imageUrl || currentUser?.avatar}
              size={18}
              showStatus={false}
            />
            <span className="text-2xs text-muted-foreground truncate">{currentUserName}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {playlist.map((item, idx) => (
        <YouTubePlaylistItem
          key={`${item.id}-${idx}`}
          item={item}
          idx={idx}
          activeVideoId={activeVideoId}
          currentUserName={currentUserName}
          currentUser={currentUser}
          participants={participants}
          canEdit={canEdit}
          playlistLength={playlist.length}
          drag={drag}
          onPlayVideo={onPlayVideo}
          onPlayNext={onPlayNext}
          onRemoveItem={onRemoveItem}
        />
      ))}
    </>
  );
};
