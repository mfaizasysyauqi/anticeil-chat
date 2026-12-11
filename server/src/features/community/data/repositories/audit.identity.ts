import { kvGet } from '../../../../core/infrastructure/db';
import { isAnonId } from './notifications-audit.shared';

export interface AuditActorIdentity {
  actorId: string | null;
  actorName: string;
  actorAvatar: string | null;
}

export async function resolveActorIdentity(params: {
  req?: any;
  ds?: any;
  dbReady?: boolean;
  getDbUserProfile?: (ds: any, userId: string) => Promise<any>;
  getReqUserId?: (req: any) => string;
  fallbackName?: string;
}): Promise<AuditActorIdentity> {
  const { req, ds, getDbUserProfile, getReqUserId, fallbackName } = params;
  const principal = req?.principal || {};
  const userId =
    (getReqUserId ? getReqUserId(req) : null) ||
    principal?.id ||
    principal?.sub ||
    req?.user?.id ||
    null;

  const resolvedId = userId && !isAnonId(String(userId)) ? String(userId) : null;

  let profile: any = null;
  if (resolvedId && getDbUserProfile) {
    try {
      profile = await getDbUserProfile(ds, resolvedId);
    } catch {}
  }

  let kvProfile: any = null;
  let kvIdentityMeta: any = null;
  if (resolvedId) {
    kvProfile = await kvGet<any>(`user_profile_kv_${resolvedId}`, null);
    kvIdentityMeta = await kvGet<any>(`identity_meta_kv_${resolvedId}`, null);
  }

  const principalName =
    principal?.name ||
    [principal?.firstName, principal?.lastName].filter(Boolean).join(' ').trim() ||
    principal?.username ||
    (principal?.email ? String(principal.email).split('@')[0] : '');

  const cleanFallback =
    fallbackName && fallbackName !== 'Admin' && fallbackName !== 'Pengguna' ? fallbackName : '';

  const actorName =
    (kvIdentityMeta?.displayName && String(kvIdentityMeta.displayName).trim()) ||
    (profile?.name && String(profile.name).trim()) ||
    (kvProfile?.displayName && String(kvProfile.displayName).trim()) ||
    (kvProfile?.name && String(kvProfile.name).trim()) ||
    (principalName && String(principalName).trim()) ||
    cleanFallback ||
    fallbackName ||
    'Anggota Colony';

  const actorAvatar =
    profile?.avatar || kvProfile?.avatarUrl || principal?.imageUrl || null;

  return {
    actorId: resolvedId,
    actorName,
    actorAvatar,
  };
}
