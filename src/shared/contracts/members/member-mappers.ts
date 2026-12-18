import type { ColonyMember } from './member';

function cosmeticFields(u: any) {
  return {
    nameplate: u.nameplate || 'none',
    avatarDecoration: u.avatarDecoration || 'none',
    profileEffect: u.profileEffect || 'none',
    profileFrame: u.profileFrame || 'none',
    displayNameStyle: u.displayNameStyle || 'default',
    customCosmeticUrls: u.customCosmeticUrls || null,
  };
}

export function mapColonyMemberRow(u: any): ColonyMember {
  return {
    id: u.id || u.userId,
    name:
      u.name ||
      `${u.firstName || ''} ${u.lastName || ''}`.trim() ||
      u.username ||
      u.email?.split('@')[0] ||
      'Pengguna Anticeil',
    email: u.email || '',
    avatar: u.avatar || u.imageUrl || null,
    username:
      u.username || u.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
    role: (u.role || 'member') as any,
    roleLabel: u.roleLabel,
    platformRole: u.platformRole,
    isBooster: Boolean(u.isBooster),
    subscriptionPlan: u.subscriptionPlan || 'free',
    status: (u.status || 'online') as any,
    customStatus: u.customStatus,
    nickname: u.nickname,
    ...cosmeticFields(u),
  };
}

export function mapCommunityMemberRow(u: any): ColonyMember {
  const firstName = u.firstName || '';
  const lastName = u.lastName || '';
  const fullName =
    u.name || `${firstName} ${lastName}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
  return {
    id: u.id,
    name: fullName,
    email: u.email || '',
    avatar: u.avatar || u.imageUrl || null,
    username: u.username || u.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
    role: (u.platformRole === 'OWNER' ||
    u.platformRole === 'ADMIN' ||
    u.role === 'platform_admin'
      ? 'admin'
      : 'member') as any,
    roleLabel: u.roleLabel,
    platformRole: u.platformRole,
    isBooster: Boolean(u.isBooster),
    subscriptionPlan: u.subscriptionPlan || 'free',
    status: (u.status || 'online') as any,
    ...cosmeticFields(u),
  };
}

export function mapUserRow(u: any): ColonyMember {
  const firstName = u.firstName || '';
  const lastName = u.lastName || '';
  const fullName =
    `${firstName} ${lastName}`.trim() || u.email?.split('@')[0] || 'Pengguna Anticeil';
  return {
    id: u.id,
    name: fullName,
    email: u.email || '',
    avatar: u.imageUrl || u.avatar || null,
    username: u.username || u.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') || null,
    role: (u.platformRole === 'OWNER' || u.platformRole === 'ADMIN' ? 'admin' : 'member') as any,
    platformRole: u.platformRole,
    status: 'online' as const,
    ...cosmeticFields(u),
  };
}

export function isProbeUser(u: any): boolean {
  const email = (u?.email || '').toLowerCase();
  const username = (u?.username || '').toLowerCase();
  const name = (u?.name || `${u?.firstName || ''} ${u?.lastName || ''}`).trim().toLowerCase();
  return !(username.includes('apcheck') || email.includes('apcheck') || name.includes('probe x'));
}
