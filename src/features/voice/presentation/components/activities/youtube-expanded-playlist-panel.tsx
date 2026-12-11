import React from 'react';
import { ChevronLeft, X } from 'lucide-react';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import { YouTubePlaylistView } from '@/features/voice/presentation/components/activities/youtube-playlist-view';

interface YouTubeExpandedPlaylistPanelProps {
  channel: ColonyChannel;
  activeVideoId: string | null;
  ytPlaylist: YouTubeVideoItem[];
  ytVideos: YouTubeVideoItem[];
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  canEdit: boolean;
  onPlayPlaylistItem: (item: YouTubeVideoItem) => void;
  onReorderPlaylist?: (newPlaylist: YouTubeVideoItem[]) => void;
  onRemovePlaylistItem?: (index: number, video: YouTubeVideoItem) => void;
  onPlayNext?: (index: number, video: YouTubeVideoItem) => void;
  renderHostPopover: (align?: 'left' | 'right') => React.ReactNode;
  onClose: () => void;
}

export function YouTubeExpandedPlaylistPanel({
  channel,
  activeVideoId,
  ytPlaylist,
  ytVideos,
  currentUserName,
  currentUser,
  participants,
  canEdit,
  onPlayPlaylistItem,
  onReorderPlaylist,
  onRemovePlaylistItem,
  onPlayNext,
  renderHostPopover,
  onClose,
}: YouTubeExpandedPlaylistPanelProps) {
  const { t } = useTranslation();

  return (
    <>
      <div
        className="absolute inset-0 bg-scrim/60 backdrop-blur-xs z-35 animate-in fade-in duration-200"
        onClick={onClose}
      />

      <div className="absolute inset-y-0 left-0 z-40 w-full max-w-sm sm:max-w-md bg-background/95 backdrop-blur-2xl border-r border-border shadow-2xl flex flex-col p-4 animate-in slide-in-from-left duration-200">
        <div className="flex items-center justify-between pb-3 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              title={t('Tutup Playlist')}
            >
              <ChevronLeft className="w-5 h-5 stroke-[2.5]" />
            </button>
            <div>
              <h3 className="text-sm font-bold text-foreground leading-tight">
                {t('{{name}} Playlist', {
                  name: channel?.name || t('General Voice'),
                })}
              </h3>
              <p className="text-2xs text-muted-foreground">
                {t('Video {{current}}/{{total}}', {
                  current: Math.max(
                    1,
                    ytPlaylist.findIndex((v) => v.id === activeVideoId) + 1,
                  ),
                  total: Math.max(ytPlaylist.length, 1),
                })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {renderHostPopover('right')}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto custom-scrollbar pr-1 pt-3">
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
