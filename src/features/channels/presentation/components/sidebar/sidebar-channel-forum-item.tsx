import { MessagesSquare, Lock } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { SidebarChannelItemActions, SidebarChannelActivityBadge } from '@/features/channels/presentation/components/sidebar/sidebar-channel-item-actions';

interface SidebarChannelForumItemProps {
  channel: ColonyChannel;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  threadsMap: Record<string, any[]>;
  channelThreads: any[];
  activeThread: any;
  setActiveThread: (thread: any) => void;
  onItemClick?: () => void;
  onOpenInvite: () => void;
  onOpenEditChannel: (channel: ColonyChannel) => void;
  selectedActivityAppId?: string | null;
  activeCallChannelId: string | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarChannelForumItem({
  channel: ch,
  activeChannelId,
  setActiveChannelId,
  threadsMap,
  channelThreads,
  activeThread,
  setActiveThread,
  onItemClick,
  onOpenInvite,
  onOpenEditChannel,
  selectedActivityAppId,
  activeCallChannelId,
  t,
}: SidebarChannelForumItemProps) {
  const isActiveCh = activeChannelId === ch.id;
  const childThreads =
    threadsMap[ch.id] || (activeChannelId === ch.id ? channelThreads : []);

  return (
    <div key={ch.id} className="space-y-0.5">
      <div
        onClick={() => {
          setActiveChannelId(ch.id);
          setActiveThread(null);
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-left group cursor-pointer relative',
          isActiveCh
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <MessagesSquare
          className={cn(
            'w-4 h-4 shrink-0 transition-colors',
            isActiveCh ? 'text-primary' : 'text-muted-foreground/70 group-hover:text-foreground',
          )}
        />
        <span className="truncate flex-1">{ch.name}</span>
        {ch.isPrivate && (
          <span title={t('Private Channel')}>
            <Lock className="w-3 h-3 text-muted-foreground/60 shrink-0" />
          </span>
        )}
        <SidebarChannelActivityBadge
          channel={ch}
          activeCallChannelId={activeCallChannelId}
          selectedActivityAppId={selectedActivityAppId}
          t={t}
        />
        <SidebarChannelItemActions
          channel={ch}
          isActiveCh={isActiveCh}
          onOpenInvite={onOpenInvite}
          onOpenEditChannel={onOpenEditChannel}
          t={t}
        />
      </div>

      {/* Nested Threads under Forum Channel */}
      {childThreads && childThreads.length > 0 && (
        <div className="ml-4 pl-2.5 border-l border-border/40 space-y-0.5 my-0.5">
          {childThreads.map((th) => {
            const isThActive =
              activeChannelId === ch.id && activeThread?.id === th.id;
            return (
              <div
                key={th.id}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveChannelId(ch.id);
                  setActiveThread(th);
                  onItemClick?.();
                }}
                className={cn(
                  'flex items-center gap-2 px-2 py-1 rounded-md text-xs font-medium cursor-pointer transition-colors',
                  isThActive
                    ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
                    : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                )}
              >
                <span className="text-muted-foreground/50 text-2xs font-mono leading-none">
                  └──
                </span>
                <span className="truncate flex-1">{th.name}</span>
                {th.messageCount > 0 && (
                  <span className="text-xss text-muted-foreground/60 font-mono px-1 rounded bg-muted/40">
                    {th.messageCount}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
