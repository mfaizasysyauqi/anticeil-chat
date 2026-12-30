import React from 'react';
import { Bell, MessagesSquare, MoreVertical, Pin, Settings, Phone, Video } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ThreadsPanel, type ChannelThreadItem } from '@/shared/ui/threads/threads-popover';
import { ChannelNotificationPanel, type ChannelNotificationSettings } from '@/shared/ui/channels/channel-notification-dropdown.tsx';
import { PinnedMessagesPanel } from '@/shared/ui/channels/pinned-messages-popover.tsx';
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/shared/ui/dialog';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import type { ColonyChannel, ColonyMessage } from '@/core/types';
import { ChannelHeaderTitle } from '@/shared/ui/channels/channel-header-title';
import { ChannelMemberListToggle } from '@/shared/ui/channels/channel-member-list-toggle.tsx';
import { ChannelTranslateMenu, type ChannelTranslationState } from '@/shared/ui/channels/channel-translate-menu.tsx';

export interface ChannelTopHeaderBarProps {
  activeChannel: ColonyChannel | null;
  channelDisplayName?: string;
  channelPaddingClass?: string;
  isHome?: boolean;
  onOpenMobileChannels: () => void;
  // Threads props
  isThreadsPopoverOpen: boolean;
  setIsThreadsPopoverOpen: (open: boolean) => void;
  channelThreads: ChannelThreadItem[];
  threadSearchQuery: string;
  setThreadSearchQuery: (query: string) => void;
  onOpenCreateThreadModal: () => void;
  onSelectThread: (thread: ChannelThreadItem) => void;
  // Notification props
  isNotificationDropdownOpen: boolean;
  setIsNotificationDropdownOpen: (open: boolean) => void;
  channelNotification: ChannelNotificationSettings;
  onUpdateNotification: (
    level?: 'default' | 'all' | 'mentions' | 'nothing',
    isMuted?: boolean,
    duration?: string | null,
  ) => void;
  // Pinned messages props
  isPinnedPopoverOpen: boolean;
  setIsPinnedPopoverOpen: (open: boolean) => void;
  pinnedMessages: ColonyMessage[];
  onJumpToMessage: (msgId: string) => void;
  onTogglePin: (msgId: string) => void;
  // Member list props
  showMemberList: boolean;
  setShowMemberList: (show: boolean) => void;
  onOpenMobileMembers: () => void;
  // Call props
  onStartVoiceCall?: () => void;
  onStartVideoCall?: () => void;
  isCallActive?: boolean;
  onOpenEditChannel?: (channel: ColonyChannel) => void;
  // Search props
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  translationState?: ChannelTranslationState;
  /** Optional custom right-side controls (used by Kanban and Forum channels to keep a single top bar). */
  rightSlot?: React.ReactNode;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChannelTopHeaderBar({
  activeChannel,
  channelDisplayName,
  channelPaddingClass = CHANNEL_HORIZONTAL_PADDING,
  isHome = false,
  onOpenMobileChannels,
  onStartVoiceCall,
  onStartVideoCall,
  isCallActive = false,
  onOpenEditChannel,
  isThreadsPopoverOpen,
  setIsThreadsPopoverOpen,
  channelThreads,
  threadSearchQuery,
  setThreadSearchQuery,
  onOpenCreateThreadModal,
  onSelectThread,
  isNotificationDropdownOpen,
  setIsNotificationDropdownOpen,
  channelNotification,
  onUpdateNotification,
  isPinnedPopoverOpen,
  setIsPinnedPopoverOpen,
  pinnedMessages,
  onJumpToMessage,
  onTogglePin,
  showMemberList,
  setShowMemberList,
  onOpenMobileMembers,
  searchQuery,
  setSearchQuery,
  translationState,
  rightSlot,
  t,
}: ChannelTopHeaderBarProps) {
  const [isDmProfilePopupOpen, setIsDmProfilePopupOpen] = React.useState(false);

  React.useEffect(() => {
    const onStateChanged = (e: Event) => {
      const open = Boolean((e as CustomEvent<boolean>).detail);
      setIsDmProfilePopupOpen(open);
    };
    window.addEventListener('anticeil:dm-profile-open-changed', onStateChanged);
    return () => window.removeEventListener('anticeil:dm-profile-open-changed', onStateChanged);
  }, []);

  const isDmMode = Boolean(
    isHome ||
    activeChannel?.category === 'DIRECT MESSAGES' ||
    activeChannel?.category?.toLowerCase()?.includes('direct') ||
    activeChannel?.description?.toLowerCase()?.includes('percakapan langsung') ||
    activeChannel?.isDirectMessage ||
    activeChannel?.isGroupDm ||
    activeChannel?.id?.startsWith('dm-') ||
    activeChannel?.id?.startsWith('gdm-')
  );

  const [isOverflowOpen, setIsOverflowOpen] = React.useState(false);

  const openOverflowTarget = (target: 'threads' | 'notifications' | 'pinned') => {
    setIsOverflowOpen(false);
    setIsThreadsPopoverOpen(target === 'threads');
    setIsNotificationDropdownOpen(target === 'notifications');
    setIsPinnedPopoverOpen(target === 'pinned');
  };

  const closeOverflowTarget = () => {
    setIsThreadsPopoverOpen(false);
    setIsNotificationDropdownOpen(false);
    setIsPinnedPopoverOpen(false);
  };

  const handleOverflowOpenChange = (open: boolean) => {
    setIsOverflowOpen(open);
    if (open) closeOverflowTarget();
  };

  const overflowSection = isThreadsPopoverOpen
    ? 'threads'
    : isNotificationDropdownOpen
      ? 'notifications'
      : isPinnedPopoverOpen
        ? 'pinned'
        : null;

  const overflowTitle =
    overflowSection === 'threads'
      ? t('Threads')
      : overflowSection === 'notifications'
        ? t('Pengaturan Notifikasi')
        : overflowSection === 'pinned'
          ? t('Pesan Tersemat')
          : '';

  const overflowDescription =
    overflowSection === 'threads'
      ? t('Diskusi terfokus per topik di saluran ini.')
      : overflowSection === 'notifications'
        ? t('Atur cara kamu menerima notifikasi dari saluran ini.')
        : overflowSection === 'pinned'
          ? t('Pesan penting yang disematkan di saluran ini.')
          : '';

  return (
    <div className={`sticky top-0 z-20 h-12 border-b border-sidebar-border ${channelPaddingClass} flex items-center justify-between shrink-0 bg-background overflow-hidden`}>
      <ChannelHeaderTitle
        activeChannel={activeChannel}
        channelDisplayName={channelDisplayName}
        isDmMode={isDmMode}
        onOpenEditChannel={onOpenEditChannel}
        onOpenMobileChannels={onOpenMobileChannels}
        t={t}
      />

      {/* Top Bar Actions */}
      {rightSlot !== undefined ? (
        <div className="flex min-w-0 flex-1 items-center justify-end gap-2 pl-3">
          {!isDmMode && activeChannel && onOpenEditChannel && (
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onOpenEditChannel(activeChannel)}
                  className="size-8 shrink-0 text-foreground/70 hover:text-foreground hover:bg-accent/60 transition-colors cursor-pointer"
                  title={t('Pengaturan Channel')}
                  aria-label={t('Pengaturan Channel')}
                >
                  <Settings className="size-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
                {t('Pengaturan Channel')}
              </TooltipContent>
            </Tooltip>
          )}
          {rightSlot}
        </div>
      ) : (
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* 1-3. Overflow menu: Threads, Notifikasi, Pesan Tersemat */}
        <div className="relative inline-flex items-center">
          <DropdownMenu open={isOverflowOpen} onOpenChange={handleOverflowOpenChange}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-foreground/70 hover:text-foreground hover:bg-accent/60 transition-colors cursor-pointer"
                title={t('Opsi lainnya')}
                aria-label={t('Opsi lainnya')}
              >
                <MoreVertical className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {!isDmMode && (
                <DropdownMenuItem
                  onSelect={() => openOverflowTarget('threads')}
                  className="gap-2 cursor-pointer"
                >
                  <MessagesSquare className="size-3.5 text-muted-foreground" />
                  <span>{t('Thread')}</span>
                  {channelThreads.length > 0 && (
                    <span className="ml-auto text-2xs text-muted-foreground">
                      {channelThreads.length}
                    </span>
                  )}
                </DropdownMenuItem>
              )}
              {!isDmMode && (
                <DropdownMenuItem
                  onSelect={() => openOverflowTarget('notifications')}
                  className="gap-2 cursor-pointer"
                >
                  <Bell className="size-3.5 text-muted-foreground" />
                  <span>{t('Pengaturan Notifikasi')}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onSelect={() => openOverflowTarget('pinned')}
                className="gap-2 cursor-pointer"
              >
                <Pin className="size-3.5 text-muted-foreground" />
                <span>{t('Pesan Tersemat')}</span>
                {pinnedMessages.length > 0 && (
                  <span className="ml-auto text-2xs text-muted-foreground">
                    {pinnedMessages.length}
                  </span>
                )}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Channel Settings Button (Server channels) */}
        {!isDmMode && activeChannel && onOpenEditChannel && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenEditChannel(activeChannel)}
                className="size-8 text-foreground/70 hover:text-foreground hover:bg-accent/60 transition-colors cursor-pointer"
                title={t('Pengaturan Channel')}
                aria-label={t('Pengaturan Channel')}
              >
                <Settings className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Pengaturan Channel')}
            </TooltipContent>
          </Tooltip>
        )}
        {/* DM Voice Call Button */}
        {isDmMode && onStartVoiceCall && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onStartVoiceCall}
                className={cn(
                  'size-8 transition-colors cursor-pointer',
                  isCallActive ? 'text-success-text bg-success/15' : 'text-foreground/70 hover:text-foreground hover:bg-accent/60'
                )}
                aria-label={t('Mulai Panggilan Suara')}
              >
                <Phone className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Mulai Panggilan Suara')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* DM Video Call Button */}
        {isDmMode && onStartVideoCall && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={onStartVideoCall}
                className={cn(
                  'size-8 transition-colors cursor-pointer',
                  isCallActive ? 'text-success-text bg-success/15' : 'text-foreground/70 hover:text-foreground hover:bg-accent/60'
                )}
                aria-label={t('Mulai Panggilan Video')}
              >
                <Video className="size-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Mulai Panggilan Video')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* 4. Member List Toggle (Server) / Show User Profile Pop-up Toggle (DM mode) */}
        <ChannelMemberListToggle
          activeChannel={activeChannel}
          isDmMode={isDmMode}
          isDmProfilePopupOpen={isDmProfilePopupOpen}
          showMemberList={showMemberList}
          setShowMemberList={setShowMemberList}
          onOpenMobileMembers={onOpenMobileMembers}
          t={t}
        />

        {/* 4B. Auto-Translate Room Control (Colony Boost / Pollen+ DM) */}
        <ChannelTranslateMenu translationState={translationState} t={t} />

        {/* 5. Search Box */}
        <ResponsiveSearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={channelDisplayName || activeChannel?.name ? t('Cari {{target}}', { target: channelDisplayName || activeChannel?.name }) : t('Cari')}
          inputWidth="w-32 sm:w-40 md:w-48 transition-all duration-200 focus-within:w-56"
        />
      </div>
      )}

      <Dialog
        open={overflowSection !== null}
        onOpenChange={(open) => {
          if (!open) closeOverflowTarget();
        }}
      >
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle>{overflowTitle}</DialogTitle>
            <DialogDescription>{overflowDescription}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {overflowSection === 'threads' && (
            <ThreadsPanel
              channelThreads={channelThreads}
              threadSearchQuery={threadSearchQuery}
              setThreadSearchQuery={setThreadSearchQuery}
              onOpenCreateThreadModal={onOpenCreateThreadModal}
              onSelectThread={onSelectThread}
              onClose={closeOverflowTarget}
            />
          )}
          {overflowSection === 'notifications' && (
            <ChannelNotificationPanel
              channelNotification={channelNotification}
              onUpdateNotification={onUpdateNotification}
            />
          )}
          {overflowSection === 'pinned' && (
            <PinnedMessagesPanel
              pinnedMessages={pinnedMessages}
              onJumpToMessage={onJumpToMessage}
              onTogglePin={onTogglePin}
              onClose={closeOverflowTarget}
            />
          )}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
}


