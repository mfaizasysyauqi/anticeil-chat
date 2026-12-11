import React from 'react';
import {
  Columns3,
  Hash,
  Megaphone,
  Podcast,
  Lock,
} from 'lucide-react';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { SidebarChannelItemActions, SidebarChannelActivityBadge } from '@/features/channels/presentation/components/sidebar/sidebar-channel-item-actions';
import { SidebarChannelVoiceItem } from '@/features/channels/presentation/components/sidebar/sidebar-channel-voice-item';
import { SidebarChannelForumItem } from '@/features/channels/presentation/components/sidebar/sidebar-channel-forum-item';

export interface SidebarChannelItemProps {
  channel: ColonyChannel;
  activeChannelId: string;
  setActiveChannelId: (id: string) => void;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  setIsCallPiP: (pip: boolean) => void;
  activeCallCounts?: Record<string, number>;
  selectedActivityAppId?: string | null;
  threadsMap: Record<string, any[]>;
  channelThreads: any[];
  activeThread: any;
  setActiveThread: (thread: any) => void;
  onItemClick?: () => void;
  onOpenInvite: () => void;
  onOpenEditChannel: (channel: ColonyChannel) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export const SidebarChannelItem: React.FC<SidebarChannelItemProps> = ({
  channel: ch,
  activeChannelId,
  setActiveChannelId,
  activeCallChannelId,
  setActiveCallChannelId,
  setIsCallPiP,
  activeCallCounts = {},
  selectedActivityAppId,
  threadsMap,
  channelThreads,
  activeThread,
  setActiveThread,
  onItemClick,
  onOpenInvite,
  onOpenEditChannel,
  currentUser,
  requireAuth,
  t,
}) => {
  const isActiveCh = activeChannelId === ch.id;

  if (ch.type === 'voice') {
    return (
      <SidebarChannelVoiceItem
        channel={ch}
        activeChannelId={activeChannelId}
        setActiveChannelId={setActiveChannelId}
        activeCallChannelId={activeCallChannelId}
        setActiveCallChannelId={setActiveCallChannelId}
        setIsCallPiP={setIsCallPiP}
        activeCallCounts={activeCallCounts}
        onItemClick={onItemClick}
        onOpenInvite={onOpenInvite}
        onOpenEditChannel={onOpenEditChannel}
        currentUser={currentUser}
        requireAuth={requireAuth}
        t={t}
      />
    );
  }

  if (ch.type === 'forum') {
    return (
      <SidebarChannelForumItem
        channel={ch}
        activeChannelId={activeChannelId}
        setActiveChannelId={setActiveChannelId}
        threadsMap={threadsMap}
        channelThreads={channelThreads}
        activeThread={activeThread}
        setActiveThread={setActiveThread}
        onItemClick={onItemClick}
        onOpenInvite={onOpenInvite}
        onOpenEditChannel={onOpenEditChannel}
        selectedActivityAppId={selectedActivityAppId}
        activeCallChannelId={activeCallChannelId}
        t={t}
      />
    );
  }

  if (ch.type === 'kanban') {
    return (
      <div key={ch.id} className="relative group">
        <div
          onClick={() => {
            setActiveChannelId(ch.id);
            onItemClick?.();
          }}
          className={cn(
            'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-left group cursor-pointer relative',
            isActiveCh
              ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
              : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          )}
        >
          <Columns3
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
          <SidebarChannelItemActions
            channel={ch}
            isActiveCh={isActiveCh}
            onOpenInvite={onOpenInvite}
            onOpenEditChannel={onOpenEditChannel}
            t={t}
          />
        </div>
      </div>
    );
  }

  // Default: text, announcement, or stage
  const ChannelIcon =
    ch.type === 'announcement' || ch.isAnnouncement
      ? Megaphone
      : ch.type === 'stage'
      ? Podcast
      : Hash;

  return (
    <div key={ch.id} className="space-y-0.5">
      <div
        onClick={() => {
          setActiveChannelId(ch.id);
          onItemClick?.();
        }}
        className={cn(
          'w-full flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium transition-all text-left group cursor-pointer relative',
          isActiveCh
            ? 'bg-accent text-accent-foreground font-semibold shadow-2xs'
            : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
        )}
      >
        <ChannelIcon
          className={cn(
            'w-4 h-4 shrink-0 transition-colors',
            isActiveCh ? 'text-primary' : 'text-muted-foreground/70 group-hover:text-foreground',
          )}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 truncate">
            <span className="truncate">{ch.name}</span>
            {ch.type === 'stage' && isActiveCh && (
              <span className="px-1.5 py-0.2 rounded-full bg-success/15 text-success-text text-[9px] font-bold shrink-0 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                {t('Live')}
              </span>
            )}
          </div>
        </div>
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
    </div>
  );
};
