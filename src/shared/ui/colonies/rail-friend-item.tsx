import { Pin } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { GroupDmAvatar } from '@/shared/ui/colony-icon';
import { formatUnreadBadge, hasHydratedUnreadCounts } from '@/shared/utils/rail-utils';
import type { RailFriendItem as RailFriendEntry } from '@/shared/utils/colonies/derive-rail-friends';
import { useTranslation } from '@/core/i18n';

export interface RailFriendItemProps {
  f: RailFriendEntry;
  parentFolderId?: string;
  activeChannelId?: string | null;
  currentUser?: { id?: string } | null;
  unreadCounts?: Record<string, number | string>;
  showUnreadBadges?: boolean;
  pinnedFriendIds: string[];
  draggedItemId: string | null;
  draggedFromFolderId: string | null;
  dragOverTargetId: string | null;
  setDraggedItemId: (id: string | null) => void;
  setDraggedFromFolderId: (id: string | null) => void;
  setDragOverTargetId: (id: string | null) => void;
  setDragOverFolderId: (id: string | null) => void;
  handleDropOnItem: (sourceId: string, targetId: string, sourceFolderId: string | null) => void;
  onSelectFriend?: (friend: RailFriendEntry) => void;
}

export function RailFriendItem({
  f,
  parentFolderId,
  activeChannelId,
  currentUser,
  unreadCounts,
  showUnreadBadges,
  pinnedFriendIds,
  draggedItemId,
  draggedFromFolderId,
  dragOverTargetId,
  setDraggedItemId,
  setDraggedFromFolderId,
  setDragOverTargetId,
  setDragOverFolderId,
  handleDropOnItem,
  onSelectFriend,
}: RailFriendItemProps) {
    const { t } = useTranslation();
    const isDmActive =
      activeChannelId === `dm-${f.id}` ||
      activeChannelId === f.id ||
      (Boolean(activeChannelId?.startsWith('dm-')) && Boolean(activeChannelId?.includes(f.id)));
    const friendUnread = showUnreadBadges
      ? formatUnreadBadge(
          unreadCounts?.[f.id] ??
            unreadCounts?.[`dm-${f.id}`] ??
            (hasHydratedUnreadCounts(unreadCounts) ? 0 : f.unreadCount),
        )
      : null;
    const hasProfileImage = Boolean(f.imageUrl || f.avatar);
    const isBeingDragged = draggedItemId === f.id;
    const isTargetOfDrag = dragOverTargetId === f.id;

    return (
      <div
        key={f.id}
        className={cn(
          'relative group w-full flex items-center justify-center transition-all',
          isBeingDragged && 'opacity-40 scale-95'
        )}
        draggable={true}
        onDragStart={(e) => {
          e.dataTransfer.setData('text/plain', f.id);
          e.dataTransfer.effectAllowed = 'move';
          setDraggedItemId(f.id);
          setDraggedFromFolderId(parentFolderId || null);
        }}
        onDragEnd={() => {
          setDraggedItemId(null);
          setDraggedFromFolderId(null);
          setDragOverTargetId(null);
          setDragOverFolderId(null);
        }}
        onDragOver={(e) => {
          if (!draggedItemId || draggedItemId === f.id) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverTargetId !== f.id) setDragOverTargetId(f.id);
        }}
        onDragLeave={() => {
          if (dragOverTargetId === f.id) setDragOverTargetId(null);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!draggedItemId || draggedItemId === f.id) return;
          handleDropOnItem(draggedItemId, f.id, draggedFromFolderId);
        }}
      >
        <span
          className={cn(
            'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
            isDmActive
              ? 'h-10'
              : friendUnread
              ? 'h-2 group-hover:h-5'
              : 'h-0 group-hover:h-3.5 opacity-80',
          )}
        />

        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => {
                try {
                  const uid = currentUser?.id || 'guest';
                  const key = `anticeil_recent_friends_${uid}`;
                  const raw = localStorage.getItem(key);
                  const prev = raw ? JSON.parse(raw) : [];
                  const next = [f.id, ...(Array.isArray(prev) ? prev : []).filter((id: string) => id !== f.id)].slice(0, 10);
                  localStorage.setItem(key, JSON.stringify(next));
                  window.dispatchEvent(new CustomEvent('anticeil_recent_friends_updated', { detail: next }));
                } catch {}
                onSelectFriend?.(f);
              }}
              className={cn(
                'relative size-10 flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0 rounded-full',
                isTargetOfDrag
                  ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar scale-105 shadow-md'
                  : isDmActive
                  ? hasProfileImage
                    ? 'ring-1 ring-primary/30 shadow-xs'
                    : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                  : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
              )}
            >
              {f.isGroupDm ? (
                <GroupDmAvatar
                  name={f.name || 'Pengguna'}
                  imageUrl={f.imageUrl || f.avatar}
                  size={40}
                  isActive={isDmActive}
                />
              ) : (
                <CommunityAvatar
                  name={f.name || 'Pengguna'}
                  imageUrl={f.imageUrl || f.avatar}
                  size={40}
                  isActive={isDmActive}
                  className="rounded-full"
                />
              )}

              {/* Pinned indicator */}
              {pinnedFriendIds.includes(f.id) && (
                <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-sidebar border border-border/80 flex items-center justify-center z-20 shadow-xs">
                  <Pin className="size-2 text-primary rotate-45" />
                </span>
              )}

              {/* Online Status Dot (1-on-1 Friends only) */}
              {!f.isGroupDm && (
                <span
                  className={cn(
                    'absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-sidebar',
                    f.status === 'online'
                      ? 'bg-success'
                      : f.status === 'idle'
                      ? 'bg-warning'
                      : f.status === 'dnd'
                      ? 'bg-destructive'
                      : 'bg-muted-foreground/40',
                  )}
                />
              )}

              {/* Discord-style bottom-right unread badge pill for friend */}
              <CountBadge count={friendUnread} placement="corner" className="animate-in zoom-in-75" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
            <div>
              <div className="font-bold">{f.name}</div>
              {friendUnread && (
                <div className="text-xss text-destructive-text">{friendUnread} {t('Belum dibaca')}</div>
              )}
              <div className="text-xss text-muted-foreground capitalize">
                {f.isGroupDm ? t('Group DM') : t(f.status || 'Offline')}
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </div>
    );
}
