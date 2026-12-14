import type { Colony } from '@/core/types';

const MANAGEMENT_PERMISSIONS = new Set(['manage_colony', 'administrator']);

export function canManageColony(
  colony?: Colony | null,
  currentUser?: { role?: string } | null,
): boolean {
  if (!colony) return false;

  const role = String(colony.role || '').toLowerCase();
  if (role === 'owner' || role === 'admin') return true;
  if (String(currentUser?.role || '').toLowerCase() === 'owner') return true;

  const roles = Array.isArray((colony as any).roles) ? (colony as any).roles : [];
  const roleId = (colony as any).roleId;

  const mine = roles.find(
    (candidate: any) =>
      candidate &&
      ((roleId && String(candidate.id) === String(roleId)) ||
        (role && String(candidate.name || '').toLowerCase() === role)),
  );

  const permissions = Array.isArray(mine?.permissions) ? mine.permissions : [];

  return permissions.some((permission: string) =>
    MANAGEMENT_PERMISSIONS.has(String(permission).toLowerCase()),
  );
}

export function canDeleteColony(
  colony?: Colony | null,
  currentUser?: { id?: string; role?: string } | null,
): boolean {
  if (!colony || colony.id === 'anticeil') return false;

  return (
    String(colony.role || '').toLowerCase() === 'owner' ||
    (Boolean(colony.ownerId) &&
      Boolean(currentUser?.id) &&
      String(colony.ownerId) === String(currentUser?.id)) ||
    String(currentUser?.role || '').toLowerCase() === 'owner'
  );
}
