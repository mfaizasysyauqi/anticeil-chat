import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { clampUserSettingsWithFamilySafeguards } from '../../../family/data/repositories/family.service';
import { normalizeActivityPrivacySettings, normalizePermissionsSettings, normalizePrivacySettings } from './permissions.normalize';
import { ActivityPrivacySettingsPayload, DEFAULT_ACTIVITY_PRIVACY_SETTINGS, DEFAULT_PERMISSIONS_SETTINGS, DEFAULT_PRIVACY_SETTINGS, PermissionsSettingsPayload, PolicyEvalContext, PrivacySettingsPayload } from '../../domain/entities/permissions.types';

export function syncPrivacyAndPermissions(settings: any, incomingPatch?: any): any {
  const out = settings && typeof settings === 'object' ? { ...settings } : {};
  const privInPatch = incomingPatch?.privacy;
  const permInPatch = incomingPatch?.permissions;

  const normalizedPerms = normalizePermissionsSettings(out.permissions, out.privacy);
  const rawPriv = out.privacy && typeof out.privacy === 'object' ? { ...out.privacy } : {};

  if (privInPatch && !permInPatch) {
    if (typeof privInPatch.allowDmsFromServerMembers === 'boolean') {
      normalizedPerms.allowDmsFromServerMembers = privInPatch.allowDmsFromServerMembers;
    }
    if (privInPatch.allowFriendRequestsFrom) {
      normalizedPerms.allowFriendRequestsFrom = {
        ...normalizedPerms.allowFriendRequestsFrom,
        ...privInPatch.allowFriendRequestsFrom,
      };
    }
    if (privInPatch.dmSpamFilter) {
      normalizedPerms.spamFilterOption =
        privInPatch.dmSpamFilter === 'all'
          ? 'all'
          : privInPatch.dmSpamFilter === 'none'
            ? 'none'
            : 'non-friends';
    }
  } else if (permInPatch?.spamFilterOption && !privInPatch?.dmSpamFilter) {
    rawPriv.dmSpamFilter =
      permInPatch.spamFilterOption === 'all'
        ? 'all'
        : permInPatch.spamFilterOption === 'none'
          ? 'none'
          : 'friends';
  }

  const normalizedPriv = normalizePrivacySettings(rawPriv, normalizedPerms);
  const normalizedActivityPriv = normalizeActivityPrivacySettings(out.activityPrivacy);

  out.permissions = normalizedPerms;
  out.privacy = normalizedPriv;
  out.activityPrivacy = normalizedActivityPriv;
  return out;
}

export async function loadUserFullSettings(
  ctx: PolicyEvalContext,
  userId: string,
): Promise<{
  raw: any;
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}> {
  if (!userId || userId === 'default-user') {
    return {
      raw: {},
      permissions: { ...DEFAULT_PERMISSIONS_SETTINGS },
      privacy: { ...DEFAULT_PRIVACY_SETTINGS },
      activityPrivacy: { ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS },
    };
  }

  let saved: any = null;
  if (ctx.ds && ctx.dbReady) {
    try {
      const ids = ctx.resolveEquivalentUserIds ? await ctx.resolveEquivalentUserIds(ctx.ds, userId) : [userId];
      const rows = await ctx.ds.query(
        'SELECT settings FROM anticeil_user_settings WHERE user_id = ANY($1) ORDER BY updated_at DESC LIMIT 1',
        [ids],
      );
      if (rows?.[0]?.settings) {
        saved = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
      }
    } catch {}
  }

  if (!saved) {
    saved = await kvGet(`user_settings_kv_${userId}`, null);
  }

  const synced = syncPrivacyAndPermissions(saved || {});
  const clamped = await clampUserSettingsWithFamilySafeguards(userId, synced);
  const finalSynced = syncPrivacyAndPermissions(clamped || {});
  return {
    raw: finalSynced,
    permissions: finalSynced.permissions,
    privacy: finalSynced.privacy,
    activityPrivacy: finalSynced.activityPrivacy,
  };
}

export async function loadUserPermissions(
  ctx: PolicyEvalContext,
  userId: string,
): Promise<PermissionsSettingsPayload> {
  const full = await loadUserFullSettings(ctx, userId);
  return full.permissions;
}

export async function getUserPrivacyAndActivitySettings(userId: string): Promise<{
  permissions: PermissionsSettingsPayload;
  privacy: PrivacySettingsPayload;
  activityPrivacy: ActivityPrivacySettingsPayload;
}> {
  const full = await loadUserFullSettings({ ds: { query: dbQuery }, dbReady: true }, userId);
  return {
    permissions: full.permissions,
    privacy: full.privacy,
    activityPrivacy: full.activityPrivacy,
  };
}

// ── KV FALLBACK STORES (used automatically when local Postgres is offline) ──
