import type React from 'react';
import { NavigateFunction } from 'react-router-dom';
import type { KanbanCard } from '@/features/kanban/index';
import {
  ColonyChannel,
  Colony,
  ColonyMember,
  ColonyMessage,
  CommunityAttachment,
} from '@/features/chat/domain/entities/chat-types';

export interface ChatChannelViewProps {
  activeChannel: ColonyChannel | null;
  isHome: boolean;
  isCallPiP: boolean;
  setIsMobileChannelsOpen: (open: boolean) => void;
  onOpenSidebar?: () => void;
  isThreadsPopoverOpen: boolean;
  setIsThreadsPopoverOpen: (open: boolean) => void;
  channelThreads: any[];
  threadSearchQuery: string;
  setThreadSearchQuery: (query: string) => void;
  setIsCreateThreadModalOpen: (open: boolean) => void;
  setActiveThread: (th: any) => void;
  setIsThreadDrawerOpen: (open: boolean) => void;
  isNotificationDropdownOpen: boolean;
  setIsNotificationDropdownOpen: (open: boolean) => void;
  channelNotification: any;
  handleUpdateNotification: (level?: any, isMuted?: boolean, muteDuration?: string | null) => void;
  isPinnedPopoverOpen: boolean;
  setIsPinnedPopoverOpen: (open: boolean) => void;
  pinnedMessages: ColonyMessage[];
  handleJumpToMessage: (id: string) => void;
  handleTogglePin: (id: string) => void;
  showMemberList: boolean;
  setShowMemberList: React.Dispatch<React.SetStateAction<boolean>>;
  setIsMobileMembersOpen: (open: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onOpenEditChannel?: (channel: ColonyChannel) => void;
  onOpenServerEvents?: () => void;

  activeColony: Colony | null;
  currentUser: any;
  isPlusOrAbove: boolean;
  socket: any;
  activeCallChannelId: string | null;
  setActiveCallChannelId: (id: string | null) => void;
  setActiveChannelId: (id: string) => void;
  colonyChannels: ColonyChannel[];
  friends: { allFriends: any[]; [key: string]: any };
  handleCreateCallLog?: (log: any) => void;
  isActivityOpen?: boolean;
  selectedActivityAppId: string | null;
  setSelectedActivityAppId: (appId: string | null) => void;
  setIsActivityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setIsCallPiP: (pip: boolean) => void;
  navigate: NavigateFunction;

  activeThread: any;
  threadsMap: Record<string, any[]>;
  threadMessages: any[];
  forumSearchQuery: string;
  setForumSearchQuery: (query: string) => void;
  forumSort: 'active' | 'newest';
  setForumSort: React.Dispatch<React.SetStateAction<'active' | 'newest'>> | ((sort: 'active' | 'newest') => void);
  isForumComposerOpen: boolean;
  setIsForumComposerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  forumNewTitle: string;
  setForumNewTitle: (title: string) => void;
  forumNewMessage: string;
  setForumNewMessage: (msg: string) => void;
  isSubmittingForumPost: boolean;
  handleCreateForumPost: (e: React.FormEvent) => void;
  threadInputText: string;
  setThreadInputText: (text: string) => void;
  handleSendThreadMessage: (e: React.FormEvent) => void;

  displayMembers: ColonyMember[];
  handleKanbanCardsUpdate: (cards: KanbanCard[]) => void;

  replyingToMessage?: ColonyMessage | null;
  setReplyingToMessage?: React.Dispatch<React.SetStateAction<ColonyMessage | null>>;
  filteredMessages: ColonyMessage[];
  hasMoreOlderMessages?: boolean;
  isLoadingOlderMessages?: boolean;
  onLoadOlderMessages?: () => Promise<number>;
  claimedGifts: Record<string, boolean>;
  setClaimedGifts: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setIsCreateChannelOpen: (open: boolean) => void;
  handleToggleReaction: (messageId: string, emoji: string, opts?: { isSuper?: boolean }) => void;
  setNewThreadName: (name: string) => void;
  setNewThreadInitialMsg: (msg: string) => void;
  handleEditMessage?: (messageId: string, newContent: string) => void;
  handleDeleteMessage: (messageId: string, scope?: 'me' | 'everyone') => void;
  handleLaunchActivity: (appId: string, autoJoin?: boolean, channelId?: string, colonyId?: string) => void;
  messagesEndRef: React.RefObject<HTMLDivElement | null>;
  stagedAttachment: CommunityAttachment | null;
  setStagedAttachment: (att: CommunityAttachment | null) => void;
  stagedAttachments?: CommunityAttachment[];
  setStagedAttachments?: React.Dispatch<React.SetStateAction<CommunityAttachment[]>>;
  inputText: string;
  setInputText: (text: string) => void;
  handleSendMessage: (customContent?: string) => void | Promise<void>;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  setIsGiftModalOpen: (open: boolean) => void;
  isMediaPickerOpen: boolean;
  setIsMediaPickerOpen: (open: boolean) => void;
  activeMediaTab: 'gifs' | 'stickers' | 'emojis';
  setActiveMediaTab: (tab: 'gifs' | 'stickers' | 'emojis') => void;
  mediaSearchQuery: string;
  setMediaSearchQuery: (q: string) => void;
  selectedGifCategory: string | null;
  setSelectedGifCategory: (cat: string | null) => void;
  serverDbEmojis: any[];
  serverDbStickers: any[];
  handleSelectEmoji: (emoji: any) => void;
  handleSendSticker: (sticker: any) => void;
  handleSendGif: (gif: any) => void;
  setIsQuickAddEmojiOpen: (open: boolean) => void;
  setIsQuickAddStickerOpen: (open: boolean) => void;
  isTemplatePopoverOpen: boolean;
  setIsTemplatePopoverOpen: (open: boolean) => void;
  appsSearchQuery: string;
  setAppsSearchQuery: (q: string) => void;
  handleScheduleMessage: (scheduledDate: Date, customText?: string) => void | Promise<void>;
  handleCreatePoll: (question: string, options: any[], allowMultiple?: boolean, durationHours?: number) => void;
  handleSendVoiceNote?: (blob: Blob, durationSeconds: number) => void;
  messageRequests?: any[];
  handleAcceptMessageRequest?: (item: any) => void;
  handleIgnoreMessageRequest?: (item: any) => void;
  onAddMemberToGroup?: (memberId: string) => void;
  colonies?: Colony[];
  members?: ColonyMember[];
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}
