import type { Colony, ColonyChannel } from '@/core/types';
import type { NotificationItem } from '@/shared/contracts/notifications/notification';

export interface AppTopTitleBarProps {
  activeColony?: Colony | null;
  activeChannel?: ColonyChannel | null;
  homeView?: string;
  isHome?: boolean;
  isFriendsView?: boolean;
  isAiCommandCenterView?: boolean;
  onOpenDocs?: () => void;
  onJumpToNotification?: (item: NotificationItem) => void;
  className?: string;
}
