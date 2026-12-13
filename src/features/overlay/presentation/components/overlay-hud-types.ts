import type { Colony, ColonyChannel, ColonyMessage } from '@/core/types';
import type {
  OverlayCallParticipant,
  OverlayNotificationPayload,
} from '@/shared/contracts/overlay/overlay';

export type { OverlayWidgetPosition } from '@/shared/contracts/overlay/overlay';

export type LiveCallParticipantInfo = OverlayCallParticipant;

export interface OverlayNotificationItem extends OverlayNotificationPayload {
  id: string;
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
  onOpenOverlaySettings?: () => void;
}
