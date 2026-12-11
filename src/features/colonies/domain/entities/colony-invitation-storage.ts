import type { ServerInvitation } from './colony-invitation-types';

const STORAGE_KEY_SERVER_INVITES = 'anticeil_server_invitations_v1';

export const DEFAULT_SERVER_INVITATIONS: ServerInvitation[] = [];

export const loadStoredServerInvitations = loadStoredColonyInvitations;
export const saveStoredServerInvitations = saveStoredColonyInvitations;
export function loadStoredColonyInvitations(): ServerInvitation[] {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_SERVER_INVITES) : null;
    if (!raw) return DEFAULT_SERVER_INVITATIONS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      // Purge legacy dummy invitations (e.g. inv-dev-team)
      return parsed.filter((inv) => inv && inv.id && inv.id !== 'inv-dev-team' && inv.serverId !== 'explore-gaming');
    }
    return DEFAULT_SERVER_INVITATIONS;
  } catch {
    return DEFAULT_SERVER_INVITATIONS;
  }
}

export function saveStoredColonyInvitations(invitations: ServerInvitation[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_SERVER_INVITES, JSON.stringify(invitations));
    window.dispatchEvent(new Event('anticeil_server_invites_changed'));
  } catch (err) {
    console.error('Failed to save colony invitations to storage', err);
  }
}
