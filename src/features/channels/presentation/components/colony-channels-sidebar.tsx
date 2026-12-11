import { Plus, Calendar, Gem } from 'lucide-react';
import {
  ContextMenu,
  ContextMenuTrigger,
} from '@/shared/ui/context-menu';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import {
  type Colony,
  type ColonyChannel,
  type ColonyChannelType,
} from '@/features/chat/domain/entities/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings/index';
import { categoriesApi, type ColonyCategory } from '@/features/channels/data/datasources/categories-api';
import {
  SidebarColonyHeader,
  SidebarChannelItem,
  SidebarCategoryGroup,
  SidebarEditCategoryDialog,
} from '@/features/channels/presentation/components/sidebar/index';
import { useColonyChannelsSidebar } from '@/features/channels/presentation/components/sidebar/use-colony-channels-sidebar';
import { ColonySidebarUncategorizedSection } from '@/features/channels/presentation/components/sidebar/colony-sidebar-uncategorized-section';
import { ColonySidebarContextMenu } from '@/features/channels/presentation/components/sidebar/colony-sidebar-context-menu';

export interface ColonyChannelsSidebarProps {
  activeColony: Colony | null;
  channels: ColonyChannel[];
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  collapsedCategories: any;
  setCollapsedCategories: any;
  threadsMap: Record<string, any[]>;
  channelThreads: any[];
  activeThread: any;
  setActiveThread: (thread: any) => void;
  activeCallCounts?: Record<string, number>;
  onItemClick?: () => void;
  onOpenInvite: () => void;
  onOpenServerSettings: (section?: ColonySettingsSection) => void;
  onOpenCreateChannel: (category: string, type?: ColonyChannelType, categoryId?: string) => void;
  onOpenCreateCategory?: () => void;
  onDeleteCategory?: (categoryId: string) => void;
  onUpdateCategory?: (categoryId: string, name: string) => void;
  categories?: ColonyCategory[];
  onOpenCreateColony?: () => void;
  onOpenDeleteColony?: (colony: Colony) => void;
  onLeaveColony?: (colony: Colony) => void;
  onOpenEditChannel: (channel: ColonyChannel) => void;
  onUpdateColonyIcon?: (file: File) => Promise<void> | void;
  onMoveChannelCategory?: (channelId: string, categoryId?: string, categoryName?: string) => Promise<void> | void;
  setIsCallPiP: (pip: boolean) => void;
  calendarEvents?: any[];
  onOpenServerEvents?: () => void;
  selectedActivityAppId?: string | null;
  onToggleCollapseSidebar?: () => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyChannelsSidebar({
  activeColony,
  channels,
  activeChannelId,
  setActiveChannelId,
  activeCallChannelId,
  setActiveCallChannelId,
  collapsedCategories,
  setCollapsedCategories,
  threadsMap,
  channelThreads,
  activeThread,
  setActiveThread,
  activeCallCounts = {},
  onItemClick,
  onOpenInvite,
  onOpenServerSettings,
  onOpenCreateChannel,
  onOpenCreateColony,
  onOpenDeleteColony,
  onLeaveColony,
  onOpenCreateCategory,
  onDeleteCategory,
  onUpdateCategory,
  categories = [],
  onOpenEditChannel,
  onUpdateColonyIcon,
  onMoveChannelCategory,
  setIsCallPiP,
  calendarEvents = [],
  onOpenServerEvents,
  selectedActivityAppId,
  onToggleCollapseSidebar,
  currentUser,
  requireAuth,
  t,
}: ColonyChannelsSidebarProps) {
  const {
    editingCategory,
    setEditingCategory,
    hideMutedChannels,
    setHideMutedChannels,
    draggingChannelId,
    setDraggingChannelId,
    dragOverCategoryId,
    setDragOverCategoryId,
    handleMoveChannel,
    colonyChannels,
    colonyCategories,
    getCategoryChannels,
    uncategorizedChannels,
    handleCollapseAll,
  } = useColonyChannelsSidebar({
    activeColony,
    channels,
    categories,
    setCollapsedCategories,
    onMoveChannelCategory,
  });

  const renderDraggableChannel = (ch: ColonyChannel) => {
    const isDraggingThis = draggingChannelId === ch.id;

    return (
      <div
        key={ch.id}
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData('text/plain', ch.id);
          e.dataTransfer.effectAllowed = 'move';
          setDraggingChannelId(ch.id);
        }}
        onDragEnd={() => {
          setDraggingChannelId(null);
          setDragOverCategoryId(null);
        }}
        className={cn(
          'transition-all duration-150 cursor-grab active:cursor-grabbing select-none',
          isDraggingThis && 'opacity-30 scale-[0.99]',
        )}
      >
        <SidebarChannelItem
          channel={ch}
          activeChannelId={activeChannelId}
          setActiveChannelId={setActiveChannelId}
          activeCallChannelId={activeCallChannelId}
          setActiveCallChannelId={setActiveCallChannelId}
          setIsCallPiP={setIsCallPiP}
          activeCallCounts={activeCallCounts}
          selectedActivityAppId={selectedActivityAppId}
          threadsMap={threadsMap}
          channelThreads={channelThreads}
          activeThread={activeThread}
          setActiveThread={setActiveThread}
          onItemClick={onItemClick}
          onOpenInvite={onOpenInvite}
          onOpenEditChannel={onOpenEditChannel}
          currentUser={currentUser}
          requireAuth={requireAuth}
          t={t}
        />
      </div>
    );
  };

  return (
    <>
      <SidebarColonyHeader
        activeColony={activeColony}
        currentUser={currentUser}
        onUpdateColonyIcon={onUpdateColonyIcon}
        onOpenServerSettings={onOpenServerSettings}
        onOpenCreateChannel={onOpenCreateChannel}
        onOpenCreateCategory={onOpenCreateCategory}
        onOpenCreateColony={onOpenCreateColony}
        onOpenDeleteColony={onOpenDeleteColony}
        onLeaveColony={onLeaveColony}
        onToggleCollapseSidebar={onToggleCollapseSidebar}
        t={t}
      />

      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div className="flex-1 min-h-0 overflow-y-auto px-2 py-2 pb-16 custom-scrollbar flex flex-col">
            {activeColony && (
              <div className="space-y-0.5 mb-3">
                {(() => {
                  const count = calendarEvents.filter(
                    (ev) =>
                      ev.colonyId === activeColony.id ||
                      (ev.hubName && ev.hubName.toLowerCase() === activeColony.name.toLowerCase()),
                  ).length;
                  return (
                    <button
                      type="button"
                      onClick={() => onOpenServerEvents?.()}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] hover:bg-sidebar-accent/60 text-muted-foreground hover:text-foreground transition-all cursor-pointer group text-xs font-semibold"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Calendar className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                        <span className="truncate">{count} {count === 1 ? t('Event') : t('Events')}</span>
                      </div>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => onOpenServerSettings('boost')}
                  className="w-full flex items-center justify-between px-2 py-1.5 rounded-[6px] hover:bg-sidebar-accent/60 text-muted-foreground hover:text-foreground transition-all cursor-pointer group text-xs font-semibold"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Gem className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                    <span className="truncate">{t('Colony Boosts')}</span>
                  </div>
                </button>
              </div>
            )}

            <div className="space-y-4">
              {colonyChannels.length === 0 ? (
                <div className="px-2.5 py-4 text-center">
                  <p className="text-2xs text-muted-foreground/60 leading-relaxed mb-2">
                    {t('Belum ada channel')}
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenCreateChannel('CHANNELS', 'text')}
                    className="h-7 text-xs px-2.5 gap-1 w-full"
                  >
                    <Plus className="w-3 h-3" />
                    {t('Buat Channel')}
                  </Button>
                </div>
              ) : (
                <>
                  <ColonySidebarUncategorizedSection
                    uncategorizedChannels={uncategorizedChannels}
                    collapsedCategories={collapsedCategories}
                    setCollapsedCategories={setCollapsedCategories}
                    draggingChannelId={draggingChannelId}
                    setDraggingChannelId={setDraggingChannelId}
                    dragOverCategoryId={dragOverCategoryId}
                    setDragOverCategoryId={setDragOverCategoryId}
                    handleMoveChannel={handleMoveChannel}
                    renderChannel={renderDraggableChannel}
                    onOpenCreateChannel={onOpenCreateChannel}
                    t={t}
                  />

                  {colonyCategories.map((cat) => {
                    const catChannels = getCategoryChannels(cat);
                    const isCollapsed = Boolean(collapsedCategories?.[cat.id]);
                    const isDragOverThis = dragOverCategoryId === cat.id;

                    if (
                      (cat.id.startsWith('cat_forum_') ||
                        cat.id.startsWith('cat_kanban_') ||
                        cat.name === 'FORUM CHANNELS' ||
                        cat.name === 'KANBAN BOARDS') &&
                      catChannels.length === 0 &&
                      !draggingChannelId
                    ) {
                      return null;
                    }

                    return (
                      <SidebarCategoryGroup
                        key={cat.id}
                        category={cat}
                        channels={catChannels}
                        isCollapsed={isCollapsed}
                        isDragOver={isDragOverThis}
                        onToggleCollapse={() =>
                          setCollapsedCategories((prev: any) => ({
                            ...prev,
                            [cat.id]: !prev?.[cat.id],
                          }))
                        }
                        onCollapseAll={handleCollapseAll}
                        onOpenCreateChannel={onOpenCreateChannel}
                        onEditCategory={(c) => setEditingCategory(c)}
                        onDeleteCategory={(catId) => {
                          if (onDeleteCategory) {
                            onDeleteCategory(catId);
                          } else {
                            categoriesApi.deleteCategory(catId, activeColony?.id || 'anticeil');
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (dragOverCategoryId !== cat.id) {
                            setDragOverCategoryId(cat.id);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                          if (dragOverCategoryId === cat.id) {
                            setDragOverCategoryId(null);
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDragOverCategoryId(null);
                          setDraggingChannelId(null);
                          const channelId = e.dataTransfer.getData('text/plain');
                          if (channelId) {
                            handleMoveChannel(channelId, cat.id, cat.name);
                          }
                        }}
                        renderChannel={renderDraggableChannel}
                        t={t}
                      />
                    );
                  })}
                </>
              )}
            </div>

            <div className="flex-1 min-h-[140px] cursor-default" />
          </div>
        </ContextMenuTrigger>

        <ColonySidebarContextMenu
          hideMutedChannels={hideMutedChannels}
          setHideMutedChannels={setHideMutedChannels}
          onOpenCreateChannel={() => onOpenCreateChannel('CHANNELS', 'text')}
          onOpenCreateCategory={onOpenCreateCategory}
          onOpenInvite={onOpenInvite}
          t={t}
        />
      </ContextMenu>

      <SidebarEditCategoryDialog
        editingCategory={editingCategory}
        onClose={() => setEditingCategory(null)}
        onUpdateCategory={onUpdateCategory}
        t={t}
      />
    </>
  );
}
