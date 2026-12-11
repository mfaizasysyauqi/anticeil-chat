import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';


export const IDENTITY_COOLDOWN_DAYS = 14;

export const IDENTITY_COOLDOWN_MS = IDENTITY_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export interface UsernameHoldEntry {
  username: string;
  ownerUserId: string;
  heldUntil: string;
  canRevert: boolean;
  createdAt: string;
}

export interface UserIdentityMetaKv {
  userId: string;
  username?: string;
  usernameLastChangedAt?: string | null;
  displayName?: string;
  displayNameLastChangedAt?: string | null;
  previousDisplayName?: string | null;
  previousDisplayNameHeldUntil?: string | null;
  displayNameCanRevert?: boolean;
}

export interface IdentityChangeStatus {
  username: string;
  usernameLastChangedAt: string | null;
  usernameCooldownEndsAt: string | null;
  isUsernameCooldownActive: boolean;
  previousUsername: string | null;
  previousUsernameHeldUntil: string | null;
  canRevertUsername: boolean;
  heldUsernames: Array<{
    username: string;
    heldUntil: string;
    canRevert: boolean;
  }>;
  displayName: string;
  firstName: string;
  lastName: string;
  displayNameLastChangedAt: string | null;
  displayNameCooldownEndsAt: string | null;
  isDisplayNameCooldownActive: boolean;
  previousDisplayName: string | null;
  previousDisplayNameHeldUntil: string | null;
  canRevertDisplayName: boolean;
}

export interface ResolvedIdentityRow {
  userId: string;
  identityId: string | null;
  username: string;
  usernameLastChangedAt: string | null;
  displayName: string;
  firstName: string;
  lastName: string;
  displayNameLastChangedAt: string | null;
  previousDisplayName: string | null;
  previousDisplayNameHeldUntil: string | null;
  displayNameCanRevert: boolean;
}
