import React from 'react';
import {
  Menu,
  Volume2,
  MessagesSquare,
  Columns3,
  Hash,
  Megaphone,
  Podcast,
  Lock,
  Users,
  UserRound,
  Search,
  Phone,
  Video,
  Settings,
  Languages,
  Check,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  SUPPORTED_TRANSLATE_LANGUAGES,
  type SupportedTranslateLang,
} from '@/features/chat/services/translation-service';
import { Button } from '@/components/ui/button';
import { isDesktopViewport } from '@/core/constants/layout';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { GroupDmAvatar } from '@/features/colonies/components/colony-icon';
import { CHANNEL_HORIZONTAL_PADDING } from '@/lib/layout-constants';
import { ThreadsPopover, type ChannelThreadItem } from '@/features/threads';
import { ChannelNotificationDropdown, type ChannelNotificationSettings } from './channel-notification-dropdown';
import { PinnedMessagesPopover } from './pinned-messages-popover';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import type { ColonyChannel, ColonyMessage } from '@/chat/chat-types';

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
  // Auto-translate room controls
  translationState?: {
    enabled: boolean;
    canAutoTranslate: boolean;
    targetLang: SupportedTranslateLang;
    isColonyScope: boolean;
    colonyBoostTier: number;
    onToggleAutoTranslate: () => void;
    onChangeTargetLang: (lang: SupportedTranslateLang) => void;
  };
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
      <div className="flex items-center gap-2 min-w-0 flex-1 mr-2 overflow-hidden">
        {/* Responsive Sidebar Nav Toggle (Burger on Mobile/Tablet, PanelLeftOpen on Desktop when collapsed) */}
        <SidebarNavToggle onClick={onOpenMobileChannels} />

        {activeChannel?.isGroupDm || activeChannel?.id?.startsWith('gdm-') ? (
          <GroupDmAvatar
            name={activeChannel.name}
            imageUrl={activeChannel.avatar || (activeChannel as any).iconUrl}
            size={22}
          />
        ) : isDmMode ? (
          <span className="text-muted-foreground font-bold text-base shrink-0 select-none">@</span>
        ) : activeChannel?.type === 'voice' ? (
          <Volume2 className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : activeChannel?.type === 'forum' ? (
          <MessagesSquare className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : activeChannel?.type === 'kanban' ? (
          <Columns3 className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : activeChannel?.type === 'announcement' || activeChannel?.isAnnouncement ? (
          <Megaphone className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : activeChannel?.type === 'stage' ? (
          <Podcast className="w-5 h-5 text-muted-foreground shrink-0" />
        ) : (
          <Hash className="w-5 h-5 text-muted-foreground shrink-0" />
        )}
        <div
          onClick={() => {
            if (!isDmMode && activeChannel && onOpenEditChannel) {
              onOpenEditChannel(activeChannel);
            }
          }}
          className={cn(
            'flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden',
            !isDmMode && onOpenEditChannel && 'cursor-pointer hover:opacity-85 transition-opacity',
          )}
          title={!isDmMode && onOpenEditChannel ? t('Klik untuk membuka Pengaturan Channel') : undefined}
        >
          {activeChannel?.id?.startsWith('dm-') && !activeChannel?.isGroupDm ? (
            <DisplayNameText
              name={channelDisplayName || activeChannel.name}
              userId={activeChannel.dmUserId || activeChannel.id.replace(/^dm-/, '')}
              displayNameStyle={(activeChannel as any)?.displayNameStyle}
              className="text-sm font-semibold text-foreground truncate min-w-0 block"
              title={channelDisplayName || activeChannel.name}
            />
          ) : (
            <span
              className="text-sm font-semibold text-foreground truncate min-w-0 block"
              title={channelDisplayName || (activeChannel ? activeChannel.name : t('Belum ada channel'))}
            >
              {channelDisplayName || (activeChannel ? activeChannel.name : t('Belum ada channel'))}
            </span>
          )}
          {activeChannel?.isGroupDm && activeChannel?.dmUserIds && activeChannel.dmUserIds.length > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-bold shrink-0 whitespace-nowrap">
              {activeChannel.dmUserIds.length} {t('Anggota')}
            </span>
          )}
          {activeChannel?.isPrivate && (
            <span className="px-1.5 py-0.5 rounded bg-warning/10 border border-warning/20 text-warning-text text-[10px] font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap">
              <Lock className="w-2.5 h-2.5" /> {t('Private')}
            </span>
          )}
        </div>
      </div>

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
        <Tooltip delayDuration={150}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => {
                if (isDmMode && !activeChannel?.isGroupDm) {
                  window.dispatchEvent(new CustomEvent('anticeil:toggle-dm-profile'));
                  return;
                }
                if (!isDesktopViewport()) {
                  onOpenMobileMembers();
                } else {
                  setShowMemberList(!showMemberList);
                }
              }}
              className={cn(
                'h-8 w-8 transition-colors cursor-pointer',
                (isDmMode && !activeChannel?.isGroupDm ? isDmProfilePopupOpen : showMemberList)
                  ? 'text-foreground bg-accent'
                  : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
              )}
              title={
                activeChannel?.isGroupDm
                  ? showMemberList
                    ? t('Sembunyikan Anggota Grup')
                    : t('Tampilkan Anggota Grup')
                  : isDmMode
                  ? isDmProfilePopupOpen
                    ? t('Sembunyikan Profil Pengguna')
                    : t('Tampilkan Profil Pengguna')
                  : showMemberList
                  ? t('Sembunyikan Daftar Anggota')
                  : t('Tampilkan Daftar Anggota')
              }
              aria-label={
                activeChannel?.isGroupDm
                  ? showMemberList
                    ? t('Sembunyikan Anggota Grup')
                    : t('Tampilkan Anggota Grup')
                  : isDmMode
                  ? isDmProfilePopupOpen
                    ? t('Sembunyikan Profil Pengguna')
                    : t('Tampilkan Profil Pengguna')
                  : showMemberList
                  ? t('Sembunyikan Daftar Anggota')
                  : t('Tampilkan Daftar Anggota')
              }
            >
              {isDmMode && !activeChannel?.isGroupDm ? (
                <UserRound className="w-5 h-5" />
              ) : (
                <Users className="w-5 h-5" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
            {activeChannel?.isGroupDm
              ? showMemberList
                ? t('Sembunyikan Anggota Grup')
                : t('Tampilkan Anggota Grup')
              : isDmMode
              ? isDmProfilePopupOpen
                ? t('Sembunyikan Profil Pengguna')
                : t('Tampilkan Profil Pengguna')
              : showMemberList
              ? t('Sembunyikan Daftar Anggota')
              : t('Tampilkan Daftar Anggota')}
          </TooltipContent>
        </Tooltip>

        {/* 4B. Auto-Translate Room Control (Colony Boost / Pollen+ DM) */}
        {translationState && (
          <DropdownMenu>
            <Tooltip delayDuration={150}>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'h-8 px-2 gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0',
                      translationState.enabled
                        ? 'text-primary bg-primary/15 hover:bg-primary/20'
                        : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
                    )}
                    aria-label={t('Terjemahan Otomatis')}
                  >
                    <Languages className="w-4 h-4 shrink-0" />
                    <span className="hidden lg:inline text-[11px] font-bold">
                      {translationState.enabled
                        ? `Auto ${translationState.targetLang.toUpperCase()}`
                        : translationState.targetLang.toUpperCase()}
                    </span>
                    {!translationState.canAutoTranslate && (
                      <Lock className="w-3 h-3 opacity-70 shrink-0" />
                    )}
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
                {translationState.enabled
                  ? t('Auto-Translate Aktif ({{lang}})', { lang: translationState.targetLang.toUpperCase() })
                  : translationState.isColonyScope
                    ? t('Auto-Translate Colony (Colony Boost Lv.1+)')
                    : t('Auto-Translate DM (Pollen / Nectar / Royal)')}
              </TooltipContent>
            </Tooltip>

            <DropdownMenuContent align="end" className="w-60 p-1.5">
              <div className="px-2 py-1.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">
                    {t('Terjemahan Chat')}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                    {translationState.targetLang.toUpperCase()}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-snug">
                  {translationState.isColonyScope
                    ? translationState.colonyBoostTier >= 1
                      ? t('Colony Boost aktif: semua anggota mendapat Auto-Translate.')
                      : t('Butuh Colony Boost Lv.1 (2+ Boost) untuk Auto-Translate penuh.')
                    : translationState.canAutoTranslate
                      ? t('Paket Anda mendukung Auto-Translate penuh di DM & Group DM.')
                      : t('Upgrade ke Pollen, Nectar, atau Royal untuk Auto-Translate DM.')}
                </p>
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={translationState.onToggleAutoTranslate}
                className="flex items-center justify-between text-xs font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Languages className="w-3.5 h-3.5 text-primary" />
                  <span>
                    {translationState.enabled
                      ? t('Matikan Auto-Translate')
                      : t('Aktifkan Auto-Translate')}
                  </span>
                </span>
                {!translationState.canAutoTranslate && (
                  <Lock className="w-3.5 h-3.5 text-warning-text" />
                )}
              </DropdownMenuItem>

              <DropdownMenuSeparator />

              <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t('Bahasa Target')}
              </div>
              <div className="max-h-44 overflow-y-auto">
                {SUPPORTED_TRANSLATE_LANGUAGES.map((lang) => (
                  <DropdownMenuItem
                    key={lang.code}
                    onClick={() => translationState.onChangeTargetLang(lang.code)}
                    className="flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span>
                      {lang.label} <span className="text-muted-foreground">({lang.shortLabel})</span>
                    </span>
                    {translationState.targetLang === lang.code && (
                      <Check className="w-3.5 h-3.5 text-primary" />
                    )}
                  </DropdownMenuItem>
                ))}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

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
