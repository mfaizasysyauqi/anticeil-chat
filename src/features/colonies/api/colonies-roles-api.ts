import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import { loadStoredRoles, saveStoredRoles } from '@/features/chat/data/chat-defaults';
import type { ColonyCustomRole } from '@/features/chat/domain/entities/chat-types';
import { recordAudit } from './colonies-audit';

export const coloniesRolesApi = {
  // ── Roles Management ──────────────────────────────────────────────────
  async getRoles(colonyId: string): Promise<ColonyCustomRole[]> {
    try {
      const res = await api.get<ColonyCustomRole[]>(`/v1/colony/colonies/${colonyId}/roles`);
      if (Array.isArray(res) && res.length > 0) {
        saveStoredRoles(colonyId, res);
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    if (stored.length > 0) return stored;
    return [];
  },

  async createRole(
    colonyId: string,
    payload: {
      name: string;
      color: string;
      permissions?: string[];
      icon?: string | null;
      style?: string;
      hoist?: boolean;
      mentionable?: boolean;
      requirements?: any[];
    },
  ): Promise<ColonyCustomRole> {
    const newRole: ColonyCustomRole = {
      id: `role_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      colonyId,
      name: payload.name,
      color: payload.color || resolveCssVarHex('--accent-indigo', '#6366f1'),
      permissions: payload.permissions || ['SEND_MESSAGES'],
      icon: payload.icon ?? null,
      style: payload.style || 'solid',
      hoist: Boolean(payload.hoist),
      mentionable: Boolean(payload.mentionable),
      requirements: payload.requirements || [],
    };
    try {
      const res = await api.post<ColonyCustomRole>(`/v1/colony/colonies/${colonyId}/roles`, newRole);
      if (res && res.id) {
        const stored = loadStoredRoles(colonyId);
        saveStoredRoles(colonyId, [...stored, res]);
        recordAudit(colonyId, 'ROLE_CREATED', 'Admin', res.name, { color: res.color });
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    const updated = [...stored, newRole];
    saveStoredRoles(colonyId, updated);
    recordAudit(colonyId, 'ROLE_CREATED', 'Admin', newRole.name, { color: newRole.color });
    return newRole;
  },

  async updateRole(
    colonyId: string,
    roleId: string,
    payload: {
      name?: string;
      color?: string;
      permissions?: string[];
      position?: number;
      icon?: string | null;
      style?: string;
      hoist?: boolean;
      mentionable?: boolean;
      requirements?: any[];
    },
  ): Promise<ColonyCustomRole> {
    try {
      const res = await api.put<ColonyCustomRole>(`/v1/colony/colonies/${colonyId}/roles/${roleId}`, payload);
      if (res && res.id) {
        const stored = loadStoredRoles(colonyId);
        const updated = stored.map((r) => (r.id === roleId ? { ...r, ...res } : r));
        saveStoredRoles(colonyId, updated);
        recordAudit(colonyId, 'ROLE_UPDATED', 'Admin', res.name, { color: res.color });
        return res;
      }
    } catch {}
    const stored = loadStoredRoles(colonyId);
    let updatedRole: ColonyCustomRole | null = null;
    const updated = stored.map((r) => {
      if (r.id === roleId) {
        updatedRole = {
          ...r,
          name: payload.name !== undefined ? payload.name : r.name,
          color: payload.color !== undefined ? payload.color : r.color,
          permissions: payload.permissions !== undefined ? payload.permissions : r.permissions,
          position: payload.position !== undefined ? payload.position : r.position,
          icon: payload.icon !== undefined ? payload.icon : r.icon,
          style: payload.style !== undefined ? payload.style : r.style,
          hoist: payload.hoist !== undefined ? payload.hoist : r.hoist,
          mentionable: payload.mentionable !== undefined ? payload.mentionable : r.mentionable,
          requirements: payload.requirements !== undefined ? payload.requirements : r.requirements,
        };
        return updatedRole;
      }
      return r;
    });
    if (!updatedRole) {
      updatedRole = {
        id: roleId,
        colonyId,
        name: payload.name || 'Role',
        color: payload.color || resolveCssVarHex('--accent-indigo', '#6366f1'),
        permissions: payload.permissions || ['SEND_MESSAGES'],
        position: payload.position || 0,
        icon: payload.icon ?? null,
        style: payload.style || 'solid',
        hoist: Boolean(payload.hoist),
        mentionable: Boolean(payload.mentionable),
        requirements: payload.requirements || [],
      };
      updated.push(updatedRole);
    }
    saveStoredRoles(colonyId, updated);
    recordAudit(colonyId, 'ROLE_UPDATED', 'Admin', updatedRole.name, { color: updatedRole.color });
    return updatedRole;
  },

  async deleteRole(colonyId: string, roleId: string): Promise<{ success: boolean; id: string }> {
    try {
      await api.delete(`/v1/colony/colonies/${colonyId}/roles/${roleId}`);
    } catch {}
    const stored = loadStoredRoles(colonyId);
    saveStoredRoles(colonyId, stored.filter((r) => r.id !== roleId));
    recordAudit(colonyId, 'ROLE_DELETED', 'Admin', roleId);
    return { success: true, id: roleId };
  },
};
