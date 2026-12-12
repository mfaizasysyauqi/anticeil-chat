import { loadStoredInvites, saveStoredInvites } from '@/features/colonies/data/colony-storage';
import { loadStoredColonies, saveStoredColonies } from '@/features/chat/data/chat-defaults';;
import type { ColonyInvite } from '@/core/types';
import { inviteRequest } from './colonies-api-helpers';
import { recordAudit } from './colonies-audit';

export const coloniesInvitesApi = {
  // ── Invites Management ────────────────────────────────────────────────
  async getInvites(colonyId: string): Promise<ColonyInvite[]> {
    try {
      const res = await inviteRequest<ColonyInvite[]>(`/v1/colony/colonies/${colonyId}/invites`);
      if (Array.isArray(res)) {
        const clean = res.filter(
          (inv) => inv && !['ANTICEIL', 'KNNNLJFFM'].includes(String(inv.code || '').toUpperCase()),
        );
        saveStoredInvites(colonyId, clean);
        return clean;
      }
    } catch {}
    return loadStoredInvites(colonyId).filter(
      (inv: any) => inv && !['ANTICEIL', 'KNNNLJFFM'].includes(String(inv.code || '').toUpperCase()),
    );
  },

  async createInvite(
    colonyId: string,
    payload: { maxUses?: number; expiresAt?: string | null; channelId?: string | null },
  ): Promise<ColonyInvite> {
    const res = await inviteRequest<ColonyInvite>(`/v1/colony/colonies/${colonyId}/invites`, {
      method: 'POST',
      body: JSON.stringify({
        maxUses: payload.maxUses || 0,
        expiresAt: payload.expiresAt || null,
        channelId: payload.channelId || null,
      }),
    });
    const stored = loadStoredInvites(colonyId).filter(
      (i: any) => i.id !== res.id && i.code !== res.code,
    );
    saveStoredInvites(colonyId, [res, ...stored]);
    recordAudit(colonyId, 'INVITE_CREATE', res.inviterName || 'Admin', res.code);
    return res;
  },

  async revokeInvite(colonyId: string, inviteId: string): Promise<{ success: boolean; id: string }> {
    await inviteRequest(`/v1/colony/colonies/${colonyId}/invites/${encodeURIComponent(inviteId)}`, {
      method: 'DELETE',
    });
    const stored = loadStoredInvites(colonyId);
    saveStoredInvites(
      colonyId,
      stored.filter((i: any) => i.id !== inviteId && i.code !== inviteId),
    );
    recordAudit(colonyId, 'INVITE_REVOKE', 'Admin', inviteId);
    return { success: true, id: inviteId };
  },

  async deleteInvite(colonyId: string, inviteId: string): Promise<{ success: boolean; id: string }> {
    return this.revokeInvite(colonyId, inviteId);
  },

  async regeneratePrimaryInvite(colonyId: string): Promise<{ success: boolean; inviteCode: string }> {
    const res = await inviteRequest<{ success: boolean; inviteCode: string }>(
      `/v1/colony/colonies/${colonyId}/invites/primary/regenerate`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    if (res?.inviteCode) {
      const stored = loadStoredColonies();
      saveStoredColonies(
        stored.map((c) => (c.id === colonyId ? { ...c, inviteCode: res.inviteCode } : c)),
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('anticeil_colonies_changed'));
      }
    }
    return res;
  },

  async getPauseInvites(colonyId: string): Promise<{
    isPaused: boolean;
    pauseDuration: string;
    pauseDMs: boolean;
    pausedUntil?: string | null;
  }> {
    try {
      return await inviteRequest(`/v1/colony/colonies/${colonyId}/pause-invites`);
    } catch {
      return { isPaused: false, pauseDuration: 'indefinite', pauseDMs: false, pausedUntil: null };
    }
  },

  async setPauseInvites(
    colonyId: string,
    payload: { isPaused: boolean; pauseDuration?: string; pauseDMs?: boolean },
  ): Promise<{ isPaused: boolean; pauseDuration: string; pauseDMs: boolean; pausedUntil?: string | null }> {
    return inviteRequest(`/v1/colony/colonies/${colonyId}/pause-invites`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
