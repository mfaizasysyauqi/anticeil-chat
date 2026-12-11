import type { Colony, ColonyChannel, ColonyMessage } from '@/features/chat/domain/entities/chat-types';

export type { OverlayWidgetPosition } from '@/features/overlay/domain/entities/overlay';

export interface LiveCallParticipantInfo {
  socketId?: string;
  userId?: string;
  userName?: string;
  userAvatar?: string | null;
  hasVideo?: boolean;
  hasAudio?: boolean;
  isScreenSharing?: boolean;
  isSpeaking?: boolean;
}

export interface OverlayNotificationItem {
  id: string;
  category: 'messages' | 'welcome' | 'go-live' | 'game-activity' | 'now-playing';
  title: string;
  body: string;
  channelId?: string;
  createdAt: number;
}

export interface AppOverlayControllerProps {
  currentUser?: any;
  currentUserName: string;
  activeColony?: Colony | null;
  activeChannel?: ColonyChannel | null;
  channels: ColonyChannel[];
  messages: ColonyMessage[];
  activeCallChannelId: string | null;
  selectedActivityAppId: string | null;
  isMuted: boolean;
  setIsMuted?: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened?: (deafened: boolean) => void;
  socket?: any;
  onSendQuickMessage?: (content: string) => Promise<void> | void;
  onReturnToCall?: () => void;
  onEndCall?: () => void;
  onSelectChannel?: (channelId: string) => void;
  onOpenRegisteredGames?: () => void;
}
