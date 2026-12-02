import React, { useState, useMemo } from 'react';
import { COLONY_LIMITS } from '@/core/types';
import {
  Plus,
  ArrowLeft,
  Trash2,
  Users,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
  SettingsListCard,
  SettingsListRow,
  SettingsBadge,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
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

interface RolesTabProps {
  activeColony: Colony;
  serverRoles: CommunityCustomRole[];
  setServerRoles: React.Dispatch<React.SetStateAction<CommunityCustomRole[]>>;
  members: ColonyMember[];
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onNavigateSection?: (section: string) => void;
  t: (key: string) => string;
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
          color: '#94a3b8',
          permissions: [],
        } as CommunityCustomRole)
      );
    }
    return serverRoles.find((r) => r.id === activeRoleId) || null;
  }, [activeRoleId, serverRoles, activeColony.id]);

  // Form edit states
  const [roleName, setRoleName] = useState('');
  const [roleColor, setRoleColor] = useState('#94a3b8');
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
    setRoleColor(r.color || '#94a3b8');
    setRoleIcon(null);
    setRoleEditorTab('display');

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

  const handleCreateNewRole = async () => {
    if (serverRoles.length >= COLONY_LIMITS.MAX_ROLES) {
      toast.error(t(`Maksimal ${COLONY_LIMITS.MAX_ROLES} role per Colony telah tercapai.`));
      return;
    }
    try {
      const created = await colonyApi.createRole(activeColony.id, {
        name: 'new role',
        color: '#94a3b8',
        permissions: ['view_channels', 'send_messages', 'attach_files', 'add_reactions'],
      });
      const roleItem: CommunityCustomRole = {
        ...created,
        name: created?.name || 'new role',
        color: created?.color || '#94a3b8',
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
      });
      const savedRole: CommunityCustomRole = {
        ...activeRole,
        name: res?.name || nextName,
        color: res?.color || roleColor,
        permissions: res?.permissions || activePerms,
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
      toast.success(t(`Peran "${nextName}" berhasil disimpan! 🛡️`));
    } catch {
      const savedRole: CommunityCustomRole = {
        ...activeRole,
        name: nextName,
        color: roleColor,
        permissions: activePerms,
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
      toast.success(t(`Peran "${nextName}" berhasil disimpan! 🛡️`));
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

  // 16 Standard Discord Role Colors
  const discordRoleColors = [
    '#1abc9c', '#2ecc71', '#3498db', '#9b59b6', '#e91e63', '#f1c40f', '#e67e22', '#e74c3c',
    '#11806a', '#1f8b4c', '#206694', '#71368a', '#ad1457', '#c27c0e', '#a84300', '#992d22',
  ];

  // ==========================================
  // VIEW 1: MAIN OVERVIEW
  // ==========================================
  if (!activeRole) {
    return (
      <div className="w-full space-y-6">
        <SettingsPageHeader title={t('Roles')} />

        {/* Center Hero Illustration Card */}
        <SettingsCard
          padding="lg"
          className="py-10 flex flex-col items-center justify-center text-center space-y-4"
        >
          {/* Mockup Member Cards with Roles */}
          <div className="flex -space-x-4 mb-2">
            <SettingsCard padding="sm" className="w-36 transform -rotate-6 space-y-2 bg-background">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full border border-primary/60 text-primary flex items-center justify-center text-xs font-bold">
                  🧑
                </div>
                <span className="text-[11px] font-bold text-foreground">Moatmon</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <SettingsBadge tone="success" className="text-[8px] px-1.5 py-0">
                  LFG
                </SettingsBadge>
                <SettingsBadge tone="warning" className="text-[8px] px-1.5 py-0">
                  Moderator
                </SettingsBadge>
                <SettingsBadge tone="primary" className="text-[8px] px-1.5 py-0">
                  VIP
                </SettingsBadge>
              </div>
            </SettingsCard>

            <SettingsCard padding="sm" className="w-36 transform rotate-3 space-y-2 z-10 bg-background">
              <div className="flex items-center gap-2">
                <div className="size-7 rounded-full border border-border text-foreground flex items-center justify-center text-xs font-bold">
                  👩
                </div>
                <span className="text-[11px] font-bold text-foreground">Val</span>
              </div>
              <div className="flex flex-wrap gap-1">
                <SettingsBadge tone="destructive" className="text-[8px] px-1.5 py-0">
                  Diamond
                </SettingsBadge>
                <SettingsBadge tone="primary" className="text-[8px] px-1.5 py-0">
                  OG
                </SettingsBadge>
              </div>
            </SettingsCard>
          </div>

          <h3 className="text-base font-extrabold text-foreground">
            {t('Organize your members')}
          </h3>
          <p className="text-xs text-muted-foreground max-w-sm leading-relaxed">
            {t('Use roles to group your colony members and assign permissions.')}
          </p>

          <SettingsButton
            variant="primary"
            size="default"
            onClick={handleCreateNewRole}
            className="px-5"
          >
            {t('Create Role')}
          </SettingsButton>
        </SettingsCard>

        {/* Default Permissions Card */}
        <SettingsCard
          interactive
          padding="md"
          onClick={() => {
            setActiveRoleId('everyone');
            setRoleName('@everyone');
            setRoleColor('#94a3b8');
            setRoleEditorTab('permissions');
          }}
          className="flex items-center justify-between group"
        >
          <div className="flex items-center gap-3.5">
            <div className="size-9 rounded-xl border border-border bg-transparent flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <span className="text-xs font-bold text-foreground block">
                {t('Default Permissions')}
              </span>
              <span className="text-[11px] text-muted-foreground">
                @everyone • {t('applies to all colony members')}
              </span>
            </div>
          </div>
          <span className="text-muted-foreground text-sm font-bold group-hover:text-foreground">
            &gt;
          </span>
        </SettingsCard>

        {/* Custom Roles List */}
        {serverRoles.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
              {t('Peran Khusus')} ({serverRoles.length})
            </span>
            <SettingsListCard>
              {serverRoles.map((role) => (
                <SettingsListRow
                  key={role.id}
                  interactive
                  onClick={() => handleSelectRole(role)}
                  className="p-3.5 group"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="size-3.5 rounded-full shrink-0 border border-border/40"
                      style={{ backgroundColor: role.color || '#94a3b8' }}
                    />
                    <span className="text-xs font-bold text-foreground">
                      {role.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <span className="text-[11px]">
                      {members.filter((m) => m.role === role.name.toLowerCase()).length}{' '}
                      {t('anggota')}
                    </span>
                    <span className="text-xs font-bold">&gt;</span>
                  </div>
                </SettingsListRow>
              ))}
            </SettingsListCard>
          </div>
        )}
      </div>
    );
  }

  // ==========================================
  // VIEW 2: ROLE EDITOR
  // ==========================================
  return (
    <div className="w-full flex flex-col md:flex-row gap-6 items-start">
      {/* Sub-Sidebar: Roles List */}
      <div className="w-full md:w-56 shrink-0 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveRoleId(null)}
            className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('Back')}</span>
          </button>

          <SettingsButton
            variant="outline"
            size="icon-sm"
            onClick={handleCreateNewRole}
            title={t('Buat Peran')}
          >
            <Plus className="w-3.5 h-3.5" />
          </SettingsButton>
        </div>

        {/* Roles list */}
        <div className="space-y-1">
          {serverRoles.map((r) => {
            const isSelected = activeRole?.id === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectRole(r)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left cursor-pointer',
                  isSelected
                    ? 'border-primary text-primary font-bold bg-transparent'
                    : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
                )}
              >
                <span
                  className="size-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: r.color || '#94a3b8' }}
                />
                <span className="truncate">{r.name}</span>
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => {
                setActiveRoleId('everyone');
                setRoleName('@everyone');
                setRoleColor('#94a3b8');
                setRoleEditorTab('permissions');
              }}
              className={cn(
                'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors text-left cursor-pointer',
                activeRole?.id === 'everyone'
                  ? 'border-primary text-primary font-bold bg-transparent'
                  : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border/60',
              )}
            >
              <span className="size-2.5 rounded-full bg-muted-foreground/60 shrink-0" />
              <span className="truncate">@everyone</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Right Editor Pane */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground truncate">
            {t('Edit Role')} — {activeRole.name}
          </h2>

          {activeRole.id !== 'everyone' && (
            <SettingsButton
              variant="ghost"
              size="icon-sm"
              onClick={() => handleDeleteRole(activeRole.id)}
              className="hover:text-destructive hover:border-destructive/40"
              title={t('Hapus Peran')}
            >
              <Trash2 className="w-4 h-4" />
            </SettingsButton>
          )}
        </div>

        {/* 4 Tabs Bar */}
        <div className="flex items-center gap-6 border-b border-border/60 text-xs font-semibold">
          {(
            [
              { id: 'display', label: t('Display') },
              { id: 'permissions', label: t('Permissions') },
              { id: 'links', label: t('Links') },
              { id: 'members', label: `${t('Manage Members')} (${roleMembers.length})` },
            ] as const
          ).map((tab) => {
            const isTabActive = roleEditorTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setRoleEditorTab(tab.id)}
                className={cn(
                  'pb-2.5 transition-colors cursor-pointer relative',
                  isTabActive
                    ? 'text-primary font-bold'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <span>{tab.label}</span>
                {isTabActive && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                )}
              </button>
            );
          })}
        </div>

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
