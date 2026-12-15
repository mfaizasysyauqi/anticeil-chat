import {
  MembersTab,
  RolesTab,
  InvitesTab,
  AccessTab,
  IntegrationsTab,
  AntAppsDirectoryTab,
  SafetySetupTab,
  AuditLogTab,
  BansTab,
} from '@/features/colony-settings/presentation/components/tabs/index';
import type { ColonySettingsTabContentProps } from '@/features/colony-settings/presentation/components/colony-settings-tab-content/types';

export function ColonySettingsModerationSections(props: ColonySettingsTabContentProps) {
  const {
    section,
    activeColony,
    currentUser,
    members,
    channels,
    t,
    onUpdateColony,
    onClose,
    onNavigateSection,
    onUpdateMembers,
    onNavigateToApps,
    onOpenWebhooks,
    onInitiateBan,
    serverInvites,
    setServerInvites,
    serverBans,
    setServerBans,
    serverRoles,
    setServerRoles,
    serverAuditLogs,
    setServerAuditLogs,
  } = props;

  return (
    <>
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
      {section === 'antapps-directory' && (
        <AntAppsDirectoryTab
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
    </>
  );
}
