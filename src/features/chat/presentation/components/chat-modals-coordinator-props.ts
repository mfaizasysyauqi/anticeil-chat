import type React from 'react';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';

export interface ChatModalsCoordinatorProps {
  colonies?: Colony[];
  isColonyEventsModalOpen: boolean;
  setIsColonyEventsModalOpen: (open: boolean) => void;
  activeColony: Colony | null;
  channels: ColonyChannel[];
  calendarEvents: any[];
  createCalendarEvent: (e: any) => Promise<any> | any;
  currentUser: any;
  setActiveCallChannelId: (id: string | null) => void;
  setActiveChannelId: (id: string) => void;

  colonyModals: any;
  channelModals: any;
  mediaModals: any;
  activeChannel: ColonyChannel | null;
  members: any[];
  setMembers: React.Dispatch<React.SetStateAction<any[]>>;
  colonyChannels: ColonyChannel[];
  setColonies: React.Dispatch<React.SetStateAction<Colony[]>>;

  isDmSearchOpen: boolean;
  setIsDmSearchOpen: (open: boolean) => void;
  dmSearchQuery: string;
  setDmSearchQuery: (q: string) => void;
  dmChannels: any[];
  setActiveColonyId: (id: string) => void;
  handleStartDM: (member: any) => void;
  activeDmUserId?: string | null;
  activeDmMember?: any;
  handleCreateCallLog?: (log: any) => void;
  isCreateGroupDmOpen?: boolean;
  setIsCreateGroupDmOpen?: (open: boolean) => void;
  handleCreateGroupDM?: (name: string, memberIds: string[]) => void;

  isGiftModalOpen: boolean;
  setIsGiftModalOpen: (open: boolean) => void;
  handleSendGift: (gift: any) => void;

  isUserSettingsOpen: boolean;
  setIsUserSettingsOpen: (open: boolean) => void;
  userSettingsInitialSection: string;
  handleOpenUserSettings?: (section?: string) => void;
  isEditProfileOpen: boolean;
  setIsEditProfileOpen: (open: boolean) => void;
  handleOpenEditProfile?: () => void;
  currentUserName: string;
  isMuted?: boolean;
  setIsMuted?: (muted: boolean) => void;
  isDeafened?: boolean;
  setIsDeafened?: (deafened: boolean) => void;
  filteredMessages?: any[];
  handleSendMessage?: (e?: React.FormEvent, customContent?: string) => Promise<void> | void;
  handleDisconnectCall?: () => void;
  updateNameMutation: any;
  updateUsernameMutation: any;
  theme: any;
  setTheme: any;
  handleGoogleSignIn: () => void;
  handleMicrosoftSignIn?: () => void;
  handleOktaSignIn?: () => void;
  onOktaSignIn?: () => void;
  handleLogout: () => void;

  isCreateThreadModalOpen: boolean;
  setIsCreateThreadModalOpen: (open: boolean) => void;
  handleCreateThread: any;
  isThreadDrawerOpen: boolean;
  setIsThreadDrawerOpen: (open: boolean) => void;
  activeThread: any;
  threadMessages: any[];
  handleSendThreadMessage: any;
  renderFormattedMessage: any;

  activeCallChannelId: string | null;
  isCallPiP: boolean;
  setIsCallPiP: (pip: boolean) => void;
  isPlusOrAbove: boolean;
  socket: any;
  selectedActivityAppId: string | null;
  setSelectedActivityAppId: (id: string | null) => void;
  setIsActivityOpen: any;
  navigate: any;

  isAuthRequiredOpen: boolean;
  setIsAuthRequiredOpen: any;
  authFeatureInfo: any;
  handleGuestLogin?: any;
  handleDevMockLogin: any;
  handleSsoLogin?: any;

  isAddFriendDialogOpen: boolean;
  setIsAddFriendDialogOpen: (open: boolean) => void;
  friends: any;
  onNavigateToApps?: () => void;

  t: (key: string, params?: Record<string, any>) => string;
}
