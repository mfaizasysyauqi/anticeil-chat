import type { Colony, ColonyChannel } from '@/core/types';

export interface AppTopTitleBarProps {
  activeColony?: Colony | null;
  activeChannel?: ColonyChannel | null;
  homeView?: string;
  isHome?: boolean;
  isFriendsView?: boolean;
  isAiCommandCenterView?: boolean;
  onOpenDocs?: () => void;
  className?: string;
}
