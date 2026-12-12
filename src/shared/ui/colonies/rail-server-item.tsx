import { BellOff } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { CountBadge } from '@/shared/ui/badge';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { type Colony } from '@/shared/contracts/colonies/colony';
import { formatUnreadBadge, resolveUnreadCount } from '@/shared/utils/rail-utils';
import { loadColonyNotifCache } from '@/shared/api/notifications/notifications-api';
import type { MiniRailModel } from '@/shared/hooks/colonies/use-mini-rail';

export interface RailServerItemProps {
  srv: Colony;
  parentFolderId?: string;
  currentActiveId: string;
  showUnreadBadges: boolean;
  unreadCounts?: Record<string, number | string>;
  draggedItemId: MiniRailModel['draggedItemId'];
  draggedFromFolderId: MiniRailModel['draggedFromFolderId'];
  dragOverTargetId: MiniRailModel['dragOverTargetId'];
  setDraggedItemId: MiniRailModel['setDraggedItemId'];
  setDraggedFromFolderId: MiniRailModel['setDraggedFromFolderId'];
  setDragOverTargetId: MiniRailModel['setDragOverTargetId'];
  setDragOverFolderId: MiniRailModel['setDragOverFolderId'];
  handleDropOnItem: MiniRailModel['handleDropOnItem'];
  handleSelect: (serverId: string) => void;
  renderIcon: (srv: Colony, active?: boolean) => React.ReactNode;
  openColonyNotifModal: (colony: Colony) => void;
}

export function RailServerItem({
  srv,
  parentFolderId,
  currentActiveId,
  showUnreadBadges,
  unreadCounts,
  draggedItemId,
  draggedFromFolderId,
  dragOverTargetId,
  setDraggedItemId,
  setDraggedFromFolderId,
  setDragOverTargetId,
  setDragOverFolderId,
  handleDropOnItem,
  handleSelect,
  renderIcon,
  openColonyNotifModal,
}: RailServerItemProps) {
  const { t } = useTranslation();
  const isActive = currentActiveId === srv.id;
  const serverUnread = showUnreadBadges
    ? formatUnreadBadge(resolveUnreadCount(unreadCounts, srv.id, srv.unreadCount))
    : null;
  const colPref = loadColonyNotifCache(srv.id);
  const isColonyMuted = Boolean(
    colPref.isMuted &&
      (!colPref.mutedUntil || Number.isNaN(Date.parse(colPref.mutedUntil)) || Date.parse(colPref.mutedUntil) > Date.now()),
  );
  const hasCustomIcon = Boolean(srv.iconUrl);
  const isBeingDragged = draggedItemId === srv.id;
  const isTargetOfDrag = dragOverTargetId === srv.id;

  return (
    <div
      key={srv.id}
      className={cn(
        'relative group w-full flex items-center justify-center transition-all',
        isBeingDragged && 'opacity-40 scale-95'
      )}
      draggable={true}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', srv.id);
        e.dataTransfer.effectAllowed = 'move';
        setDraggedItemId(srv.id);
        setDraggedFromFolderId(parentFolderId || null);
      }}
      onDragEnd={() => {
        setDraggedItemId(null);
        setDraggedFromFolderId(null);
        setDragOverTargetId(null);
        setDragOverFolderId(null);
      }}
      onDragOver={(e) => {
        if (!draggedItemId || draggedItemId === srv.id) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        if (dragOverTargetId !== srv.id) setDragOverTargetId(srv.id);
      }}
      onDragLeave={() => {
        if (dragOverTargetId === srv.id) setDragOverTargetId(null);
      }}
      onDrop={(e) => {
        e.preventDefault();
        if (!draggedItemId || draggedItemId === srv.id) return;
        handleDropOnItem(draggedItemId, srv.id, draggedFromFolderId);
      }}
    >
      <span
        className={cn(
          'absolute left-0 w-[4px] bg-foreground rounded-r-full transition-all duration-200',
          isActive
            ? 'h-10'
            : serverUnread
            ? 'h-2 group-hover:h-5'
            : 'h-0 group-hover:h-3.5 opacity-80',
        )}
      />

      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <button
            onClick={() => handleSelect(srv.id)}
            onContextMenu={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void openColonyNotifModal(srv);
            }}
            className={cn(
              'relative size-10 flex items-center justify-center font-bold text-xs transition-all duration-200 cursor-pointer shrink-0 rounded-[14px]',
              isTargetOfDrag
                ? 'ring-2 ring-primary ring-offset-2 ring-offset-sidebar scale-105 shadow-md'
                : isActive
                ? hasCustomIcon
                  ? 'ring-1 ring-primary/30 shadow-xs'
                  : 'bg-primary/20 text-primary border border-primary/30 shadow-xs'
                : 'bg-sidebar-accent text-sidebar-foreground hover:bg-sidebar-accent/80 hover:text-foreground',
            )}
          >
            {renderIcon(srv, isActive)}

            {isColonyMuted && (
              <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full bg-sidebar border border-border/80 flex items-center justify-center z-20 shadow-xs">
                <BellOff className="size-2 text-muted-foreground" />
              </span>
            )}

            <CountBadge count={serverUnread} placement="corner" className="animate-in zoom-in-75" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="right" sideOffset={10} className="font-semibold text-xs">
          <div>
            <div>{srv.name}</div>
            {serverUnread && (
              <div className="text-xss text-destructive-text">{serverUnread} {t('Belum dibaca')}</div>
            )}
            <div className="text-xss text-muted-foreground">
              {isColonyMuted ? t('Dibisukan · ') : ''}
              {t('Klik kanan: Pengaturan Notifikasi')}
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
