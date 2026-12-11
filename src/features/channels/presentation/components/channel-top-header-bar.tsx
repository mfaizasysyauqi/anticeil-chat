import React from 'react';
import { Settings, Phone, Video } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { ThreadsPopover, type ChannelThreadItem } from '@/features/threads/index';
import { ChannelNotificationDropdown, type ChannelNotificationSettings } from '@/features/channels/presentation/components/channel-notification-dropdown';
import { PinnedMessagesPopover } from '@/features/channels/presentation/components/pinned-messages-popover';
import { ResponsiveSearchBar } from '@/shared/ui/responsive-search-bar';
import type { ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';
import { ChannelHeaderTitle } from '@/features/channels/presentation/components/channel-header-title';
import { ChannelMemberListToggle } from '@/features/channels/presentation/components/channel-member-list-toggle';
import { ChannelTranslateMenu, type ChannelTranslationState } from '@/features/channels/presentation/components/channel-translate-menu';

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

      {/* Top Bar Actions: Exactly Discord Signature (Calls, E2EE, Threads, Bell, Pin, Member List / User Profile, Search) */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Channel Settings Button (Server channels) */}
        {!isDmMode && activeChannel && onOpenEditChannel && (
          <Tooltip delayDuration={150}>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onOpenEditChannel(activeChannel)}
                className="h-8 w-8 text-foreground/70 hover:text-foreground hover:bg-accent/60 transition-colors cursor-pointer"
                title={t('Pengaturan Channel')}
                aria-label={t('Pengaturan Channel')}
              >
                <Settings className="w-4 h-4" />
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
                  'h-8 w-8 transition-colors cursor-pointer',
                  isCallActive ? 'text-success-text bg-success/15' : 'text-foreground/70 hover:text-foreground hover:bg-accent/60'
                )}
                aria-label={t('Mulai Panggilan Suara')}
              >
                <Phone className="w-4 h-4" />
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
                  'h-8 w-8 transition-colors cursor-pointer',
                  isCallActive ? 'text-success-text bg-success/15' : 'text-foreground/70 hover:text-foreground hover:bg-accent/60'
                )}
                aria-label={t('Mulai Panggilan Video')}
              >
                <Video className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
              {t('Mulai Panggilan Video')}
            </TooltipContent>
          </Tooltip>
        )}

        {/* 1. Threads Popover (Server channels only) */}
        {!isDmMode && (
          <div className="hidden sm:inline-flex">
            <ThreadsPopover
              open={isThreadsPopoverOpen}
              onOpenChange={setIsThreadsPopoverOpen}
              channelThreads={channelThreads}
              threadSearchQuery={threadSearchQuery}
              setThreadSearchQuery={setThreadSearchQuery}
              onOpenCreateThreadModal={onOpenCreateThreadModal}
              onSelectThread={onSelectThread}
            />
          </div>
        )}

        {/* 2. Notification Settings Dropdown (Server channels only) */}
        {!isDmMode && (
          <div className="hidden sm:inline-flex">
            <ChannelNotificationDropdown
              open={isNotificationDropdownOpen}
              onOpenChange={setIsNotificationDropdownOpen}
              channelNotification={channelNotification}
              onUpdateNotification={onUpdateNotification}
            />
          </div>
        )}

        {/* 3. Pinned Messages Popover */}
        <div className="hidden sm:inline-flex">
          <PinnedMessagesPopover
            isOpen={isPinnedPopoverOpen}
            onOpenChange={setIsPinnedPopoverOpen}
            pinnedMessages={pinnedMessages}
            onJumpToMessage={onJumpToMessage}
            onTogglePin={onTogglePin}
          />
        </div>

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
    </div>
  );
}
