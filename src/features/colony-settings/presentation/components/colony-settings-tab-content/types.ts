import type { Dispatch, SetStateAction } from 'react';
import type {
  Colony,
  ColonyMember,
  CommunityCustomRole,
  CommunityInvite,
  ColonyBan,
  CommunityAuditEntry,
  ColonyStats,
  CommunityCustomEmoji,
  ColonyChannel,
} from '@/features/chat/domain/entities/chat-types';
import type { ColonySettingsSection } from '@/features/colony-settings/colony-settings-types';

export interface ColonySettingsTabContentProps {
  section: ColonySettingsSection;
  activeColony: Colony;
  currentUser: ColonyMember | null;
  members: ColonyMember[];
  channels: ColonyChannel[];
  t: (key: string, params?: Record<string, any>) => string;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose: () => void;
  onDeleteHub: (hub: Colony) => void;
  onNavigateSection: (section: string) => void;
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onNavigateToApps?: () => void;
  onOpenWebhooks?: () => void;
  onInitiateBan: (member: ColonyMember) => void;
  isOwnerOrAdmin: boolean;
  serverTags: string[];
  setServerTags: Dispatch<SetStateAction<string[]>>;
  serverSettingsEditName: string;
  setServerSettingsEditName: Dispatch<SetStateAction<string>>;
  serverSettingsEditDesc: string;
  setServerSettingsEditDesc: Dispatch<SetStateAction<string>>;
  serverSettingsEditColor: string;
  setServerSettingsEditColor: Dispatch<SetStateAction<string>>;
  serverSettingsEditIconUrl: string;
  setServerSettingsEditIconUrl: Dispatch<SetStateAction<string>>;
  serverEmojis: CommunityCustomEmoji[];
  setServerEmojis: Dispatch<SetStateAction<CommunityCustomEmoji[]>>;
  serverStats: ColonyStats | null;
  setServerStats: Dispatch<SetStateAction<ColonyStats | null>>;
  serverInvites: CommunityInvite[];
  setServerInvites: Dispatch<SetStateAction<CommunityInvite[]>>;
  serverBans: ColonyBan[];
  setServerBans: Dispatch<SetStateAction<ColonyBan[]>>;
  serverRoles: CommunityCustomRole[];
  setServerRoles: Dispatch<SetStateAction<CommunityCustomRole[]>>;
  serverAuditLogs: CommunityAuditEntry[];
  setServerAuditLogs: Dispatch<SetStateAction<CommunityAuditEntry[]>>;
}
