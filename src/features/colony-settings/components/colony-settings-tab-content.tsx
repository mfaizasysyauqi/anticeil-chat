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
} from '@/chat/chat-types';
import {
  ProfileTab,
  ColonyTagsTab,
  AnalyticsTab,
  BoostTab,
  EmojisTab,
  StickersTab,
  SoundboardTab,
  MembersTab,
  RolesTab,
  InvitesTab,
  AccessTab,
  IntegrationsTab,
  AppDirectoryTab,
  SafetySetupTab,
  AuditLogTab,
  BansTab,
  CommunityOverviewTab,
  OnboardingTab,
  ServerInsightsTab,
  ServerTemplateTab,
  DeleteColonyTab,
  EnterpriseSsoTab,
} from './tabs';
import type { ColonySettingsSection } from './colony-settings-dialog';

interface ColonySettingsTabContentProps {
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

export function ColonySettingsTabContent({
  section,
  activeColony,
  currentUser,
  members,
  channels,
  t,
  onUpdateColony,
  onClose,
  onDeleteHub,
  onNavigateSection,
  onUpdateMembers,
  onNavigateToApps,
  onOpenWebhooks,
  onInitiateBan,
  isOwnerOrAdmin,
  serverTags,
  setServerTags,
  serverSettingsEditName,
  setServerSettingsEditName,
  serverSettingsEditDesc,
  setServerSettingsEditDesc,
  serverSettingsEditColor,
  setServerSettingsEditColor,
  serverSettingsEditIconUrl,
  setServerSettingsEditIconUrl,
  serverEmojis,
  setServerEmojis,
  serverStats,
  setServerStats,
  serverInvites,
  setServerInvites,
  serverBans,
  setServerBans,
  serverRoles,
  setServerRoles,
  serverAuditLogs,
  setServerAuditLogs,
}: ColonySettingsTabContentProps) {
  return (
    <div className="w-full space-y-6">
      {/* 1. PROFIL SERVER */}
      {section === 'profile' && (
        <ProfileTab
          activeColony={activeColony}
          members={members}
          serverTags={serverTags}
          serverSettingsEditName={serverSettingsEditName}
          setServerSettingsEditName={setServerSettingsEditName}
          serverSettingsEditDesc={serverSettingsEditDesc}
          setServerSettingsEditDesc={setServerSettingsEditDesc}
          serverSettingsEditColor={serverSettingsEditColor}
          setServerSettingsEditColor={setServerSettingsEditColor}
          serverSettingsEditIconUrl={serverSettingsEditIconUrl}
          setServerSettingsEditIconUrl={setServerSettingsEditIconUrl}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 2. TAG SERVER */}
      {section === 'colony-tag' && (
        <ColonyTagsTab
          activeColony={activeColony}
          serverTags={serverTags}
          setServerTags={setServerTags}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 3. ENGAGEMENT */}
      {section === 'engagement' && (
        <AnalyticsTab
          activeColony={activeColony}
          serverStats={serverStats}
          setServerStats={setServerStats}
          channels={channels}
          members={members}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 4. BOOST PERKS */}
      {section === 'boost' && (
        <BoostTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 4b. ENTERPRISE & SSO */}
      {section === 'enterprise-sso' && (
        <EnterpriseSsoTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 5. EMOJI */}
      {section === 'emoji' && (
        <EmojisTab
          activeColony={activeColony}
          serverEmojis={serverEmojis}
          setServerEmojis={setServerEmojis}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 6. STICKERS */}
      {section === 'stickers' && (
        <StickersTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}

      {/* 7. SOUNDBOARD */}
      {section === 'soundboard' && (
        <SoundboardTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 6. ANGGOTA (MEMBERS) */}
      {section === 'members' && (
        <MembersTab
          activeColony={activeColony}
          currentUser={currentUser}
          members={members}
          onUpdateMembers={onUpdateMembers}
          onInitiateBan={onInitiateBan}
          t={t}
        />
      )}

      {/* 7. PERAN (ROLES) */}
      {section === 'roles' && (
        <RolesTab
          activeColony={activeColony}
          serverRoles={serverRoles}
          setServerRoles={setServerRoles}
          members={members}
          onUpdateMembers={onUpdateMembers}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}

      {/* 8. UNDANGAN (INVITES) */}
      {section === 'invites' && (
        <InvitesTab
          activeColony={activeColony}
          serverInvites={serverInvites}
          setServerInvites={setServerInvites}
          t={t}
        />
      )}

      {/* 8b. AKSES (ACCESS) */}
      {section === 'access' && (
        <AccessTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 9. INTEGRASI */}
      {section === 'integrations' && (
        <IntegrationsTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onClose={onClose}
          onOpenWebhooks={onOpenWebhooks}
          t={t}
        />
      )}

      {/* 9b. APP DIRECTORY */}
      {section === 'app-directory' && (
        <AppDirectoryTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onNavigateToApps={onNavigateToApps}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 9c. SAFETY SETUP */}
      {section === 'safety-setup' && (
        <SafetySetupTab
          activeColony={activeColony}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 10. LOG AUDIT */}
      {section === 'audit-log' && (
        <AuditLogTab
          activeColony={activeColony}
          members={members}
          serverAuditLogs={serverAuditLogs}
          setServerAuditLogs={setServerAuditLogs}
          t={t}
        />
      )}

      {/* 11. BAN */}
      {section === 'bans' && (
        <BansTab
          activeColony={activeColony}
          members={members}
          serverBans={serverBans}
          setServerBans={setServerBans}
          onUpdateMembers={onUpdateMembers}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}

      {/* 12. COMMUNITY OVERVIEW */}
      {section === 'community-overview' && (
        <CommunityOverviewTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 13. ONBOARDING */}
      {section === 'onboarding' && (
        <OnboardingTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 14. SERVER INSIGHTS */}
      {section === 'server-insights' && (
        <ServerInsightsTab
          activeColony={activeColony}
          channels={channels}
          t={t}
        />
      )}

      {/* 15. SERVER TEMPLATE */}
      {section === 'server-template' && (
        <ServerTemplateTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 16. DELETE SERVER */}
      {isOwnerOrAdmin && (section === 'delete-server' || section === 'delete') && (
        <DeleteColonyTab
          activeColony={activeColony}
          onDeleteHub={onDeleteHub}
          onClose={onClose}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}
    </div>
  );
}
