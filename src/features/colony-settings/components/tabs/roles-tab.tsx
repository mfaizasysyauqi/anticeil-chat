import React, { useState, useMemo } from 'react';
import { COLONY_LIMITS } from '@/core/types';
import { SettingsButton } from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { resolveCssVarHex } from '@/shared/utils/color';
import { colonyApi } from '@/chat/chat-api';
import type {
  Colony,
  CommunityCustomRole,
  ColonyMember,
} from '@/chat/chat-types';
import {
  RoleDisplaySubtab,
  RolePermissionsSubtab,
  RoleLinksSubtab,
  RoleMembersSubtab,
} from './roles';
import { RolesOverview } from './roles/roles-overview';
import { RolesSidebar } from './roles/roles-sidebar';
import { RolesEditorHeader } from './roles/roles-editor-header';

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

  const handleSelectRole = (r: CommunityCustomRole) => {
    setActiveRoleId(r.id);
    setRoleName(r.name);
    setRoleColor(r.color || resolveCssVarHex('--muted-foreground'));
    setRoleIcon(r.icon ?? null);
    setRoleStyle((r.style as 'solid' | 'gradient' | 'holographic') || 'solid');
    setHoist(Boolean(r.hoist));
    setMentionable(Boolean(r.mentionable));
    setRequirements(Array.isArray(r.requirements) ? r.requirements : []);
    setRoleEditorTab(r.id === 'everyone' ? 'permissions' : 'display');

    // Parse existing permissions
    const permMap: Record<string, boolean> = {};
    if (Array.isArray(r.permissions)) {
      for (const p of r.permissions) {
        if (typeof p === 'string') {
          permMap[p.toLowerCase()] = true;
        }
      }
    }
    setPermissions(permMap);

    // Initial assigned members
    const matching = members
      .filter((m) => m.role?.toLowerCase() === r.name?.toLowerCase())
      .map((m) => m.id);
    setAssignedMemberIds(matching);
  };

  const selectEveryoneRole = () => {
    const existing = serverRoles.find((r) => r.id === 'everyone');
    if (existing) {
      handleSelectRole(existing);
    } else {
      setActiveRoleId('everyone');
      setRoleName('@everyone');
      setRoleColor(resolveCssVarHex('--muted-foreground'));
      setRoleIcon(null);
      setRoleStyle('solid');
      setHoist(false);
      setMentionable(false);
      setRequirements([]);
      setRoleEditorTab('permissions');
      setPermissions({ view_channels: true, send_messages: true, add_reactions: true });
    }
  };

  const handleCreateNewRole = async () => {
    if (serverRoles.length >= COLONY_LIMITS.MAX_ROLES) {
      toast.error(t('Maksimal {{limit}} role per Colony telah tercapai.', { limit: COLONY_LIMITS.MAX_ROLES }));
      return;
    }
    try {
      const created = await colonyApi.createRole(activeColony.id, {
        name: 'new role',
        color: resolveCssVarHex('--muted-foreground'),
        permissions: ['view_channels', 'send_messages', 'attach_files', 'add_reactions'],
      });
      const roleItem: CommunityCustomRole = {
        ...created,
        name: created?.name || 'new role',
        color: created?.color || resolveCssVarHex('--muted-foreground'),
        permissions: created?.permissions || ['view_channels', 'send_messages', 'attach_files', 'add_reactions'],
      };
      setServerRoles((prev) => [...prev, roleItem]);
      handleSelectRole(roleItem);
      toast.success(t('Peran baru berhasil dibuat!'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || t('Gagal membuat peran baru'));
    }
  };

  const handleSaveRole = async () => {
    if (!activeRole) return;
    setIsSaving(true);
    const activePerms = Object.keys(permissions).filter((k) => permissions[k]);
    const nextName = activeRole.id === 'everyone' ? '@everyone' : roleName;
    try {
      const res = await colonyApi.updateRole(activeColony.id, activeRole.id, {
        name: nextName,
        color: roleColor,
        permissions: activePerms,
        icon: roleIcon,
        style: roleStyle,
        hoist,
        mentionable,
        requirements,
      });
      const savedRole: CommunityCustomRole = {
        ...activeRole,
        name: res?.name || nextName,
        color: res?.color || roleColor,
        permissions: res?.permissions || activePerms,
        icon: res?.icon !== undefined ? res.icon : roleIcon,
        style: res?.style || roleStyle,
        hoist: res?.hoist !== undefined ? res.hoist : hoist,
        mentionable: res?.mentionable !== undefined ? res.mentionable : mentionable,
        requirements: res?.requirements || requirements,
      };
      const exists = serverRoles.some((r) => r.id === activeRole.id);
      const updated = exists
        ? serverRoles.map((r) => (r.id === activeRole.id ? savedRole : r))
        : [...serverRoles, savedRole];
      setServerRoles(updated);
      window.dispatchEvent(
        new CustomEvent('anticeil_colony_roles_updated', {
          detail: { colonyId: activeColony.id, roles: updated },
        }),
      );
      toast.success(t('Peran "{{name}}" berhasil disimpan! 🛡️', { name: nextName }));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan perubahan peran.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRole = async (id: string) => {
    try {
      await colonyApi.deleteRole(activeColony.id, id);
    } catch {}
    const updated = serverRoles.filter((r) => r.id !== id);
    setServerRoles(updated);
    setActiveRoleId(null);
    toast.success(t('Peran telah dihapus.'));
  };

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
