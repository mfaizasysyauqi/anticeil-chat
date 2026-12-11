import React from 'react';
import { ListVideo, Search } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { YouTubePlaylistView } from '@/features/voice/presentation/components/activities/youtube-playlist-view';

export interface YouTubePlayerStagePlaylistPanelProps {
  mobileTab: 'browse' | 'playlist';
  setMobileTab: (tab: 'browse' | 'playlist') => void;
  activeVideoId: string | null;
  ytPlaylist: YouTubeVideoItem[];
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  ytVideos: YouTubeVideoItem[];
  canEdit: boolean;
  onPlayPlaylistItem: (item: YouTubeVideoItem) => void;
  onReorderPlaylist?: (newPlaylist: YouTubeVideoItem[]) => void;
  onRemovePlaylistItem?: (index: number, video: YouTubeVideoItem) => void;
  onPlayNext?: (index: number, video: YouTubeVideoItem) => void;
  renderHostPopover: (align?: 'left' | 'right') => React.ReactNode;
}

export function YouTubePlayerStagePlaylistPanel({
  mobileTab,
  setMobileTab,
  activeVideoId,
  ytPlaylist,
  currentUserName,
  currentUser,
  participants = [],
  ytVideos,
  canEdit,
  onPlayPlaylistItem,
  onReorderPlaylist,
  onRemovePlaylistItem,
  onPlayNext,
  renderHostPopover,
}: YouTubePlayerStagePlaylistPanelProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="md:hidden flex items-center border border-border bg-card/60 p-1 rounded-xl shrink-0 gap-1">
        <button
          type="button"
          onClick={() => setMobileTab('browse')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            mobileTab === 'browse'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:bg-muted',
          )}
        >
          <Search className="w-3.5 h-3.5" />
          <span>{t('Pilih Video')}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('playlist')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            mobileTab === 'playlist'
              ? 'bg-primary text-primary-foreground shadow-xs'
              : 'text-muted-foreground hover:bg-muted',
          )}
        >
          <ListVideo className="w-3.5 h-3.5" />
          <span>{t('Playlist ({{count}})', { count: ytPlaylist.length || 1 })}</span>
        </button>
      </div>

      <div
        className={cn(
          'flex-col gap-3',
          mobileTab === 'playlist' ? 'flex flex-1 min-h-0' : 'hidden md:flex md:flex-1 md:min-h-0',
        )}
      >
        <div className="flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-sm font-bold text-foreground">{t('Daftar Putar')}</h3>
            <p className="text-2xs text-muted-foreground">
              {t('{{count}} video dalam antrean', { count: ytPlaylist.length })}
            </p>
          </div>
          {renderHostPopover('left')}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1">
          <YouTubePlaylistView
            playlist={ytPlaylist}
            activeVideoId={activeVideoId}
            currentUserName={currentUserName}
            currentUser={currentUser}
            participants={participants}
            ytVideos={ytVideos}
            canEdit={canEdit}
            onPlayVideo={onPlayPlaylistItem}
            onReorderPlaylist={onReorderPlaylist}
            onRemoveItem={onRemovePlaylistItem}
            onPlayNext={onPlayNext}
          />
        </div>
      </div>
    </>
  );
}
