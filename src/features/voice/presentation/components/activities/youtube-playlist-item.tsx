import React from 'react';
import { Play, Equal, MoreHorizontal, Trash2, ListPlus, ArrowUp, ArrowDown } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { useTranslation } from '@/core/i18n/index';
import type { YouTubeVideoItem } from '@/features/voice/presentation/components/activities/hooks/use-youtube-player';
import type { YouTubePlaylistDrag } from '@/features/voice/presentation/components/activities/youtube-playlist-drag';

export const FALLBACK_THUMBNAIL = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='320' height='180' viewBox='0 0 320 180' fill='%2318181b'><rect width='320' height='180' fill='%2318181b'/><circle cx='160' cy='90' r='26' fill='%23ef4444'/><polygon points='153,78 173,90 153,102' fill='%23ffffff'/></svg>";

export interface YouTubePlaylistItemProps {
  item: YouTubeVideoItem;
  idx: number;
  activeVideoId: string | null;
  currentUserName: string;
  currentUser?: any;
  participants?: any[];
  canEdit: boolean;
  playlistLength: number;
  drag: YouTubePlaylistDrag;
  onPlayVideo: (video: YouTubeVideoItem) => void;
  onPlayNext?: (index: number, video: YouTubeVideoItem) => void;
  onRemoveItem?: (index: number, video: YouTubeVideoItem) => void;
}

export const YouTubePlaylistItem: React.FC<YouTubePlaylistItemProps> = ({
  item,
  idx,
  activeVideoId,
  currentUserName,
  currentUser,
  participants = [],
  canEdit,
  playlistLength,
  drag,
  onPlayVideo,
  onPlayNext,
  onRemoveItem,
}) => {
  const { t } = useTranslation();
  const {
    draggedIndex,
    dragOverIndex,
    menuOpenIndex,
    setMenuOpenIndex,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleDragStart,
    handleDragEnter,
    handleDragOver,
    handleDrop,
    handleDragEnd,
    handleMoveItem,
  } = drag;

  const isCurrentItem = item.id === activeVideoId;
  const isDragging = draggedIndex === idx;
  const isDragOver = dragOverIndex === idx && draggedIndex !== idx;
  const isMenuOpen = menuOpenIndex === idx;
  const isMyItem = item.addedBy === currentUserName;
  const canDeleteThisItem = canEdit || isMyItem;

  return (
    <div
      key={`${item.id}-${idx}`}
      data-playlist-index={idx}
      draggable={canEdit}
      onDragStart={(e) => handleDragStart(e, idx)}
      onDragEnter={(e) => handleDragEnter(e, idx)}
      onDragOver={(e) => handleDragOver(e, idx)}
      onDrop={(e) => handleDrop(e, idx)}
      onDragEnd={handleDragEnd}
      onClick={() => onPlayVideo(item)}
      className={cn(
        'group relative flex items-center gap-3 p-2.5 rounded-xl border transition-all select-none cursor-pointer',
        isCurrentItem
          ? 'bg-card border-primary/50 shadow-xs'
          : 'bg-card/70 border-border hover:border-border/80 hover:bg-card',
        isDragging && 'opacity-40 border-dashed border-primary scale-[0.99]',
        isDragOver && 'border-primary ring-2 ring-primary/60 bg-primary/10',
      )}
    >
      {/* Left Slot: Number or Play triangle when idle; Drag Handle on hover if canEdit (Discord 1:1) */}
      <div className="w-5 flex items-center justify-center shrink-0 ml-0.5">
        {canEdit ? (
          <>
            <span className={cn('group-hover:hidden transition-colors', isCurrentItem ? 'text-primary' : 'text-muted-foreground')}>
              {isCurrentItem ? (
                <Play className="w-3.5 h-3.5 fill-current text-primary" />
              ) : (
                <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                  {idx + 1}
                </span>
              )}
            </span>
            <span
              onPointerDown={(e) => handlePointerDown(e, idx)}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerCancel}
              className="hidden group-hover:flex items-center justify-center text-muted-foreground group-hover:text-foreground cursor-grab active:cursor-grabbing p-1 -m-1 touch-none"
              title={t('Tarik untuk atur urutan')}
            >
              <Equal className="w-4 h-4 stroke-[2.5]" />
            </span>
          </>
        ) : (
          <span className={isCurrentItem ? 'text-primary' : 'text-muted-foreground'}>
            {isCurrentItem ? (
              <Play className="w-3.5 h-3.5 fill-current text-primary" />
            ) : (
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {idx + 1}
              </span>
            )}
          </span>
        )}
      </div>

      {/* Thumbnail */}
      <div className="relative w-24 aspect-video rounded-lg overflow-hidden shrink-0 bg-scrim pointer-events-none select-none">
        <img
          src={item.thumbnail || `https://i.ytimg.com/vi/${item.id}/hqdefault.jpg`}
          alt={item.title}
          draggable={false}
          className="w-full h-full object-cover pointer-events-none select-none"
          onError={(e) => {
            const target = e.currentTarget;
            if (!target.dataset.triedFallback) {
              target.dataset.triedFallback = '1';
              target.src = FALLBACK_THUMBNAIL;
            }
          }}
        />
        {isCurrentItem ? (
          <span className="absolute inset-0 bg-scrim/70 flex items-center justify-center text-xss font-bold text-scrim-foreground tracking-wide">
            {t('Playing')}
          </span>
        ) : item.duration ? (
          <span className="absolute bottom-1 right-1 bg-scrim/90 text-scrim-foreground text-[9px] font-semibold px-1 py-0.2 rounded">
            {item.duration}
          </span>
        ) : null}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p
          className={cn(
            'text-xs font-semibold truncate',
            isCurrentItem ? 'text-foreground' : 'text-foreground/80',
          )}
        >
          {item.title}
        </p>
        <p className="text-2xs text-muted-foreground truncate">{item.channel}</p>
        <div className="flex items-center gap-1.5 mt-1.5">
          <CommunityAvatar
            name={item.addedBy || 'User'}
            imageUrl={
              item.addedBy === currentUserName
                ? currentUser?.imageUrl || currentUser?.avatar
                : participants.find((p) => p.userName === item.addedBy)?.userAvatar
            }
            size={18}
            showStatus={false}
          />
          <span className="text-2xs text-muted-foreground truncate">
            {item.addedBy}
          </span>
        </div>
      </div>

      {/* Right Options Dropdown (MoreHorizontal / ··· like Discord) */}
      {(canDeleteThisItem || canEdit) && (
        <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu
            open={isMenuOpen}
            onOpenChange={(open) => setMenuOpenIndex(open ? idx : null)}
          >
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  'size-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-all cursor-pointer',
                  isMenuOpen ? 'opacity-100 bg-muted/80' : 'opacity-0 group-hover:opacity-100'
                )}
                title={t('Opsi video')}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-44 bg-card/95 backdrop-blur-md border-border text-foreground p-1 space-y-0.5 shadow-xl z-[200]"
            >
              {/* Move Up */}
              {canEdit && idx > 0 && (
                <DropdownMenuItem
                  onClick={() => {
                    setMenuOpenIndex(null);
                    handleMoveItem(idx, 'up');
                  }}
                  className="flex items-center gap-2 text-xs font-medium text-foreground hover:bg-muted rounded-md py-1.5 px-2.5 cursor-pointer transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                  <span>{t('Pindahkan ke atas')}</span>
                </DropdownMenuItem>
              )}

              {/* Move Down */}
              {canEdit && idx < playlistLength - 1 && (
                <DropdownMenuItem
                  onClick={() => {
                    setMenuOpenIndex(null);
                    handleMoveItem(idx, 'down');
                  }}
                  className="flex items-center gap-2 text-xs font-medium text-foreground hover:bg-muted rounded-md py-1.5 px-2.5 cursor-pointer transition-colors"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                  <span>{t('Pindahkan ke bawah')}</span>
                </DropdownMenuItem>
              )}

              {/* Play Next Option */}
              {canEdit && !isCurrentItem && (
                <DropdownMenuItem
                  onClick={() => {
                    setMenuOpenIndex(null);
                    onPlayNext?.(idx, item);
                  }}
                  className="flex items-center gap-2 text-xs font-medium text-foreground hover:bg-muted rounded-md py-1.5 px-2.5 cursor-pointer transition-colors"
                >
                  <ListPlus className="w-3.5 h-3.5" />
                  <span>{t('Play next')}</span>
                </DropdownMenuItem>
              )}

              {/* Delete Option (Red styled like Discord) */}
              {canDeleteThisItem && (
                <DropdownMenuItem
                  onClick={() => {
                    setMenuOpenIndex(null);
                    onRemoveItem?.(idx, item);
                  }}
                  className="flex items-center gap-2 text-xs font-semibold text-destructive-text hover:text-destructive-foreground hover:bg-destructive-solid focus:text-destructive-foreground focus:bg-destructive-solid rounded-md py-1.5 px-2.5 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t('Delete')}</span>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </div>
  );
};
