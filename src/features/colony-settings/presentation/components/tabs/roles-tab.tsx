import React, { useState, useMemo } from 'react';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { resolveCssVarHex } from '@/shared/utils/color';
import type {
  Colony,
  CommunityCustomRole,
  ColonyMember,
} from '@/features/chat/domain/entities/chat-types';
import {
  RoleDisplaySubtab,
  RolePermissionsSubtab,
  RoleLinksSubtab,
  RoleMembersSubtab,
} from '@/features/colony-settings/presentation/components/tabs/roles/index';
import { RolesOverview } from '@/features/colony-settings/presentation/components/tabs/roles/roles-overview';
import { RolesSidebar } from '@/features/colony-settings/presentation/components/tabs/roles/roles-sidebar';
import { RolesEditorHeader } from '@/features/colony-settings/presentation/components/tabs/roles/roles-editor-header';
import { useRolesEditorActions } from '@/features/colony-settings/presentation/components/tabs/roles/use-roles-editor-actions';

interface RolesTabProps {
  activeColony: Colony;
  serverRoles: CommunityCustomRole[];
  setServerRoles: React.Dispatch<React.SetStateAction<CommunityCustomRole[]>>;
  members: ColonyMember[];
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onNavigateSection?: (section: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function RolesTab({
  activeColony,
  serverRoles,
  setServerRoles,
  members,
  onUpdateMembers,
  onNavigateSection,
  t,
}: RolesTabProps) {
  // If activeRoleId is null, show main "Organize your members" screen
  const [activeRoleId, setActiveRoleId] = useState<string | null>(null);
  const [roleEditorTab, setRoleEditorTab] = useState<
    'display' | 'permissions' | 'links' | 'members'
  >('display');
  const [isSaving, setIsSaving] = useState(false);

  // Active role object
  const activeRole = useMemo(() => {
    if (!activeRoleId) return null;
    if (activeRoleId === 'everyone') {
      return (
        serverRoles.find((r) => r.id === 'everyone') ||
        ({
          id: 'everyone',
          colonyId: activeColony.id,
          name: '@everyone',
          color: resolveCssVarHex('--muted-foreground'),
          permissions: [],
        } as CommunityCustomRole)
      );
    }
    return serverRoles.find((r) => r.id === activeRoleId) || null;
  }, [activeRoleId, serverRoles, activeColony.id]);

  // Form edit states
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState(() => resolveCssVarHex('--muted-foreground'));
  const [roleIcon, setRoleIcon] = useState<string | null>(null);
  const [roleStyle, setRoleStyle] = useState<'solid' | 'gradient' | 'holographic'>('solid');
  const [hoist, setHoist] = useState(false);
  const [mentionable, setMentionable] = useState(false);
  const [permissionsSearch, setPermissionsSearch] = useState('');

  // Granular Discord permissions map
  const [permissions, setPermissions] = useState<Record<string, boolean>>({
    view_channels: true,
    send_messages: true,
    embed_links: true,
    attach_files: true,
    add_reactions: true,
    connect: true,
    speak: true,
    use_voice_activity: true,
    read_message_history: true,
    create_invite: true,
    change_nickname: true,
  });

  const togglePermission = (key: string) => {
    setPermissions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const clearAllPermissions = () => {
    setPermissions({});
  };

  // Linked role requirements state
  const [requirements, setRequirements] = useState<
    Array<{ id: string; platform: string; condition: string }>
  >([]);
  const [isAddingRequirement, setIsAddingRequirement] = useState(false);

  // Members assigned to this role state
  const [assignedMemberIds, setAssignedMemberIds] = useState<string[]>([]);
  const [memberSearchInRole, setMemberSearchInRole] = useState('');
  const [isAddingMembersModalOpen, setIsAddingMembersModalOpen] = useState(false);

  const roleMembers = useMemo(() => {
    return members.filter((m) => {
      const isDirectlyAssigned = assignedMemberIds.includes(m.id);
      const isRoleMatching =
        activeRole &&
        m.role?.toLowerCase() === activeRole.name?.toLowerCase();
      const matchesSearch =
        !memberSearchInRole ||
        m.name.toLowerCase().includes(memberSearchInRole.toLowerCase()) ||
        (m.email && m.email.toLowerCase().includes(memberSearchInRole.toLowerCase()));
      return (isDirectlyAssigned || isRoleMatching) && matchesSearch;
    });
  }, [members, assignedMemberIds, activeRole, memberSearchInRole]);

  const {
    handleSelectRole,
    selectEveryoneRole,
    handleCreateNewRole,
    handleSaveRole,
    handleDeleteRole,
  } = useRolesEditorActions({
    activeColony,
    serverRoles,
    setServerRoles,
    members,
    t,
    activeRole,
    roleName,
    roleColor,
    roleIcon,
    roleStyle,
    hoist,
    mentionable,
    permissions,
    requirements,
    setActiveRoleId,
    setRoleName,
    setRoleColor,
    setRoleIcon,
    setRoleStyle,
    setHoist,
    setMentionable,
    setRequirements,
    setRoleEditorTab,
    setPermissions,
    setIsSaving,
    setAssignedMemberIds,
  });

  // ==========================================
  // VIEW 1: MAIN OVERVIEW
  // ==========================================
  if (!activeRole) {
    return (
      <RolesOverview
        serverRoles={serverRoles}
        members={members}
        onCreateRole={handleCreateNewRole}
        onSelectRole={handleSelectRole}
        onSelectEveryone={selectEveryoneRole}
        t={t}
      />
    );
  }

  // ==========================================
  // VIEW 2: ROLE EDITOR
  // ==========================================
  return (
    <div className="w-full flex flex-col md:flex-row gap-6 items-start">
      <RolesSidebar
        serverRoles={serverRoles}
        activeRoleId={activeRoleId}
        onBack={() => setActiveRoleId(null)}
        onCreateRole={handleCreateNewRole}
        onSelectRole={handleSelectRole}
        onSelectEveryone={selectEveryoneRole}
        t={t}
      />

      {/* Main Right Editor Pane */}
      <div className="flex-1 min-w-0 space-y-6">
        <RolesEditorHeader
          activeRole={activeRole}
          roleEditorTab={roleEditorTab}
          setRoleEditorTab={setRoleEditorTab}
          roleMembersCount={roleMembers.length}
          onDeleteRole={handleDeleteRole}
          t={t}
        />

        {/* TAB 1: DISPLAY */}
        {roleEditorTab === 'display' && (
          <RoleDisplaySubtab
            roleName={roleName}
            setRoleName={setRoleName}
            roleColor={roleColor}
            setRoleColor={setRoleColor}
            roleIcon={roleIcon}
            setRoleIcon={setRoleIcon}
            roleStyle={roleStyle}
            setRoleStyle={setRoleStyle}
            hoist={hoist}
            setHoist={setHoist}
            mentionable={mentionable}
            setMentionable={setMentionable}
            activeRole={activeRole}
            onUnlockWithBoosting={
              onNavigateSection ? () => onNavigateSection('boost') : undefined
            }
            t={t}
          />
        )}

        {roleEditorTab === 'permissions' && (
          <RolePermissionsSubtab
            permissions={permissions}
            togglePermission={togglePermission}
            clearAllPermissions={clearAllPermissions}
            permissionsSearch={permissionsSearch}
            setPermissionsSearch={setPermissionsSearch}
            activeRole={activeRole}
            t={t}
          />
        )}

        {roleEditorTab === 'links' && (
          <RoleLinksSubtab
            requirements={requirements}
            setRequirements={setRequirements}
            isAddingRequirement={isAddingRequirement}
            setIsAddingRequirement={setIsAddingRequirement}
            t={t}
          />
        )}

        {roleEditorTab === 'members' && (
          <RoleMembersSubtab
            activeRole={activeRole}
            activeColony={activeColony}
            members={members}
            assignedMemberIds={assignedMemberIds}
            setAssignedMemberIds={setAssignedMemberIds}
            memberSearchInRole={memberSearchInRole}
            setMemberSearchInRole={setMemberSearchInRole}
            isAddingMembersModalOpen={isAddingMembersModalOpen}
            setIsAddingMembersModalOpen={setIsAddingMembersModalOpen}
            onUpdateMembers={onUpdateMembers}
            t={t}
          />
        )}

        {/* Footer Actions */}
        <div className="pt-4 border-t border-border/60 flex items-center gap-3">
          <SettingsButton
            variant="primary"
            size="default"
            disabled={isSaving}
            onClick={handleSaveRole}
          >
            {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
          </SettingsButton>
          <SettingsButton
            variant="outline"
            size="default"
            onClick={() => setActiveRoleId(null)}
          >
            {t('Batal')}
          </SettingsButton>
        </div>
      </div>
    </div>
  );
}
