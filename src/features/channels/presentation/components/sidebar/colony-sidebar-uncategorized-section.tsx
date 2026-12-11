import type { ReactNode } from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel, ColonyChannelType } from '@/features/chat/domain/entities/chat-types';

interface ColonySidebarUncategorizedSectionProps {
  uncategorizedChannels: ColonyChannel[];
  collapsedCategories: any;
  setCollapsedCategories: any;
  draggingChannelId: string | null;
  setDraggingChannelId: (id: string | null) => void;
  dragOverCategoryId: string | null;
  setDragOverCategoryId: (id: string | null) => void;
  handleMoveChannel: (channelId: string, targetCatId?: string, targetCatName?: string) => void;
  renderChannel: (ch: ColonyChannel) => ReactNode;
  onOpenCreateChannel: (category: string, type?: ColonyChannelType, categoryId?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonySidebarUncategorizedSection({
  uncategorizedChannels,
  collapsedCategories,
  setCollapsedCategories,
  draggingChannelId,
  setDraggingChannelId,
  dragOverCategoryId,
  setDragOverCategoryId,
  handleMoveChannel,
  renderChannel,
  onOpenCreateChannel,
  t,
}: ColonySidebarUncategorizedSectionProps) {
  if (uncategorizedChannels.length > 0) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverCategoryId !== '__uncategorized__') {
            setDragOverCategoryId('__uncategorized__');
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          if (dragOverCategoryId === '__uncategorized__') {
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
            handleMoveChannel(channelId, '', '');
          }
        }}
        className={cn(
          'space-y-1 mb-2 p-1 -m-1 rounded-lg transition-all duration-150',
          dragOverCategoryId === '__uncategorized__' &&
            'ring-2 ring-primary/80 bg-primary/10 shadow-xs',
        )}
      >
        <div
          onClick={() =>
            setCollapsedCategories((prev: any) => ({
              ...prev,
              uncategorized: !prev?.uncategorized,
            }))
          }
          className="px-2 mb-1 flex items-center justify-between text-2xs font-bold text-muted-foreground/80 hover:text-foreground tracking-wider uppercase cursor-pointer select-none group/cat"
        >
          <div className="flex items-center gap-1 min-w-0">
            <ChevronDown
              className={cn(
                'w-3 h-3 transition-transform duration-200 shrink-0',
                Boolean(collapsedCategories?.uncategorized) && '-rotate-90',
              )}
            />
            <span className="truncate">{t('Tanpa Kategori')}</span>
            <span className="text-xss text-muted-foreground/60 shrink-0">
              ({uncategorizedChannels.length})
            </span>
          </div>
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCreateChannel('CHANNELS', 'text', '');
                }}
                className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors cursor-pointer"
                title={t('Buat Channel')}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
              {t('Buat Channel')}
            </TooltipContent>
          </Tooltip>
        </div>

        {!collapsedCategories?.uncategorized && (
          <div className="space-y-0.5">
            {uncategorizedChannels.map(renderChannel)}
          </div>
        )}
      </div>
    );
  }

  if (draggingChannelId) {
    return (
      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (dragOverCategoryId !== '__uncategorized__') {
            setDragOverCategoryId('__uncategorized__');
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node)) return;
          if (dragOverCategoryId === '__uncategorized__') {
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
            handleMoveChannel(channelId, '', '');
          }
        }}
        className={cn(
          'border border-dashed border-primary/50 bg-primary/5 rounded-md py-2 px-3 text-center text-2xs text-primary font-medium mb-2 transition-all animate-pulse',
          dragOverCategoryId === '__uncategorized__' && 'ring-2 ring-primary/80 bg-primary/15',
        )}
      >
        {t('Lepas di sini untuk pindahkan ke Tanpa Kategori')}
      </div>
    );
  }

  return null;
}
