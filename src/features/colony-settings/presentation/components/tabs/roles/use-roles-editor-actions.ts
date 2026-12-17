import type { Dispatch, SetStateAction } from 'react';
import { useMutation } from '@tanstack/react-query';
import { COLONY_LIMITS } from '@/core/types/index';
import { toast } from 'sonner';
import { resolveCssVarHex } from '@/shared/utils/color';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import type {
  Colony,
  CommunityCustomRole,
  ColonyMember,
} from '@/core/types';

interface UseRolesEditorActionsParams {
  activeColony: Colony;
  serverRoles: CommunityCustomRole[];
  setServerRoles: Dispatch<SetStateAction<CommunityCustomRole[]>>;
  members: ColonyMember[];
  t: (key: string, params?: Record<string, any>) => string;
  activeRole: CommunityCustomRole | null;
  roleName: string;
  roleColor: string;
  roleIcon: string | null;
  roleStyle: 'solid' | 'gradient' | 'holographic';
  hoist: boolean;
  mentionable: boolean;
  permissions: Record<string, boolean>;
  requirements: Array<{ id: string; platform: string; condition: string }>;
  setActiveRoleId: Dispatch<SetStateAction<string | null>>;
  setRoleName: Dispatch<SetStateAction<string>>;
  setRoleColor: Dispatch<SetStateAction<string>>;
  setRoleIcon: Dispatch<SetStateAction<string | null>>;
  setRoleStyle: Dispatch<SetStateAction<'solid' | 'gradient' | 'holographic'>>;
  setHoist: Dispatch<SetStateAction<boolean>>;
  setMentionable: Dispatch<SetStateAction<boolean>>;
  setRequirements: Dispatch<
    SetStateAction<Array<{ id: string; platform: string; condition: string }>>
  >;
  setRoleEditorTab: Dispatch<SetStateAction<'display' | 'permissions' | 'links' | 'members'>>;
  setPermissions: Dispatch<SetStateAction<Record<string, boolean>>>;
  setIsSaving: Dispatch<SetStateAction<boolean>>;
  setAssignedMemberIds: Dispatch<SetStateAction<string[]>>;
}

export function useRolesEditorActions({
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
}: UseRolesEditorActionsParams) {
  const { mutateAsync: createRoleAsync } = useMutation({
    mutationFn: (params: {
      colonyId: string;
      payload: Parameters<typeof colonyApi.createRole>[1];
    }) => colonyApi.createRole(params.colonyId, params.payload),
  });
  const createRole = (colonyId: string, payload: Parameters<typeof colonyApi.createRole>[1]) =>
    createRoleAsync({ colonyId, payload });

  const { mutateAsync: updateRoleAsync } = useMutation({
    mutationFn: (params: {
      colonyId: string;
      roleId: string;
      payload: Parameters<typeof colonyApi.updateRole>[2];
    }) => colonyApi.updateRole(params.colonyId, params.roleId, params.payload),
  });
  const updateRole = (
    colonyId: string,
    roleId: string,
    payload: Parameters<typeof colonyApi.updateRole>[2],
  ) => updateRoleAsync({ colonyId, roleId, payload });

  const { mutateAsync: deleteRoleAsync } = useMutation({
    mutationFn: (params: { colonyId: string; roleId: string }) =>
      colonyApi.deleteRole(params.colonyId, params.roleId),
  });
  const deleteRole = (colonyId: string, roleId: string) => deleteRoleAsync({ colonyId, roleId });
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
      const created = await createRole(activeColony.id, {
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
      const res = await updateRole(activeColony.id, activeRole.id, {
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
      toast.success(t('Peran "{{name}}" berhasil disimpan!', { name: nextName }));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan perubahan peran.'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRole = async (id: string) => {
    try {
      await deleteRole(activeColony.id, id);
    } catch {}
    const updated = serverRoles.filter((r) => r.id !== id);
    setServerRoles(updated);
    setActiveRoleId(null);
    toast.success(t('Peran telah dihapus.'));
  };

  return {
    handleSelectRole,
    selectEveryoneRole,
    handleCreateNewRole,
    handleSaveRole,
    handleDeleteRole,
  };
}
