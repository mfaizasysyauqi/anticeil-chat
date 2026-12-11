import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { isUsernameReservedOrTaken, listActiveHoldsForOwner } from './identity.holds';
import { ensureIdentityChangeTables } from './identity.tables';
import { IDENTITY_COOLDOWN_MS, IdentityChangeStatus, ResolvedIdentityRow, UserIdentityMetaKv } from '../../domain/entities/identity.types';
import { formatRemainingCooldown } from '../../domain/usecases/format-remaining-cooldown';
import { normalizeFullNameInput, normalizeUsernameInput, splitFullName } from './identity.utils';

export async function resolveIdentityRecord(userId: string): Promise<ResolvedIdentityRow> {
  const dbReady = await ensureIdentityChangeTables();
  const kvMeta = await kvGet<UserIdentityMetaKv | null>(`identity_meta_kv_${userId}`, null);

  if (dbReady) {
    try {
      const rows = await dbQuery<any>(
        `SELECT u.id AS "userId", ui.id AS "identityId", ui.email, ui.username,
                ui."usernameUpdatedAt", ui."firstName", ui."lastName",
                ui."displayNameUpdatedAt", ui."previousDisplayName",
                ui."previousDisplayNameHeldUntil", ui."displayNameCanRevert"
         FROM "user" u
         JOIN "user_identity" ui ON u."identityId" = ui.id
         WHERE u.id = $1 OR ui.id = $1
         ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
         LIMIT 1`,
        [userId],
      );
      if (rows[0]) {
        const r = rows[0];
        const first = String(r.firstName || '').trim();
        const last = String(r.lastName || '').trim();
        const displayName = [first, last].filter(Boolean).join(' ').trim() || r.username || r.email || 'Pengguna Anticeil';
        return {
          userId: String(r.userId),
          identityId: String(r.identityId),
          username: normalizeUsernameInput(r.username || ''),
          usernameLastChangedAt: r.usernameUpdatedAt ? new Date(r.usernameUpdatedAt).toISOString() : null,
          displayName,
          firstName: first || displayName,
          lastName: last,
          displayNameLastChangedAt: r.displayNameUpdatedAt ? new Date(r.displayNameUpdatedAt).toISOString() : null,
          previousDisplayName: r.previousDisplayName ? String(r.previousDisplayName) : null,
          previousDisplayNameHeldUntil: r.previousDisplayNameHeldUntil
            ? new Date(r.previousDisplayNameHeldUntil).toISOString()
            : null,
          displayNameCanRevert: Boolean(r.displayNameCanRevert),
        };
      }
    } catch {}
  }

  const displayName = normalizeFullNameInput(kvMeta?.displayName || userId);
  const split = splitFullName(displayName);
  return {
    userId,
    identityId: null,
    username: normalizeUsernameInput(kvMeta?.username || userId),
    usernameLastChangedAt: kvMeta?.usernameLastChangedAt ?? null,
    displayName,
    firstName: split.firstName,
    lastName: split.lastName,
    displayNameLastChangedAt: kvMeta?.displayNameLastChangedAt ?? null,
    previousDisplayName: kvMeta?.previousDisplayName ?? null,
    previousDisplayNameHeldUntil: kvMeta?.previousDisplayNameHeldUntil ?? null,
    displayNameCanRevert: Boolean(kvMeta?.displayNameCanRevert),
  };
}

export async function getIdentityChangeStatus(userId: string): Promise<IdentityChangeStatus> {
  const rec = await resolveIdentityRecord(userId);
  const holds = await listActiveHoldsForOwner(rec.userId);
  const nowMs = Date.now();

  const uEndMs = rec.usernameLastChangedAt
    ? new Date(rec.usernameLastChangedAt).getTime() + IDENTITY_COOLDOWN_MS
    : 0;
  const isUsernameCooldownActive = uEndMs > nowMs;
  const revertHold = holds.find((h) => h.canRevert && new Date(h.heldUntil).getTime() > nowMs) || null;

  const dEndMs = rec.displayNameLastChangedAt
    ? new Date(rec.displayNameLastChangedAt).getTime() + IDENTITY_COOLDOWN_MS
    : 0;
  const isDisplayNameCooldownActive = dEndMs > nowMs;
  const dPrevValid = Boolean(
    rec.displayNameCanRevert &&
      rec.previousDisplayName &&
      rec.previousDisplayNameHeldUntil &&
      new Date(rec.previousDisplayNameHeldUntil).getTime() > nowMs,
  );

  return {
    username: rec.username,
    usernameLastChangedAt: rec.usernameLastChangedAt,
    usernameCooldownEndsAt: uEndMs > 0 ? new Date(uEndMs).toISOString() : null,
    isUsernameCooldownActive,
    previousUsername: revertHold ? revertHold.username : null,
    previousUsernameHeldUntil: revertHold ? revertHold.heldUntil : null,
    canRevertUsername: Boolean(revertHold),
    heldUsernames: holds.map((h) => ({
      username: h.username,
      heldUntil: h.heldUntil,
      canRevert: h.canRevert,
    })),
    displayName: rec.displayName,
    firstName: rec.firstName,
    lastName: rec.lastName,
    displayNameLastChangedAt: rec.displayNameLastChangedAt,
    displayNameCooldownEndsAt: dEndMs > 0 ? new Date(dEndMs).toISOString() : null,
    isDisplayNameCooldownActive,
    previousDisplayName: dPrevValid ? rec.previousDisplayName : null,
    previousDisplayNameHeldUntil: dPrevValid ? rec.previousDisplayNameHeldUntil : null,
    canRevertDisplayName: dPrevValid,
  };
}

export async function checkUsernameAvailability(
  rawUsername: string,
  callerUserId?: string,
): Promise<{
  status: 'available' | 'revert_available' | 'current' | 'taken' | 'held' | 'held_locked' | 'invalid';
  username: string;
  heldUntil?: string | null;
  message: string;
}> {
  const clean = normalizeUsernameInput(rawUsername);
  if (!/^[a-z0-9_]{3,32}$/.test(clean)) {
    return {
      status: 'invalid',
      username: clean,
      message: 'Username harus 3–32 karakter (huruf kecil a-z, angka 0-9, atau underscore _).',
    };
  }

  if (callerUserId && callerUserId !== 'default-user') {
    const mine = await getIdentityChangeStatus(callerUserId);
    if (mine.username === clean) {
      return {
        status: 'current',
        username: clean,
        message: `Username Anda saat ini adalah @${clean}.`,
      };
    }

    const ownHold = mine.heldUsernames.find((h) => h.username === clean);
    if (ownHold) {
      if (ownHold.canRevert || !mine.isUsernameCooldownActive) {
        return {
          status: 'revert_available',
          username: clean,
          heldUntil: ownHold.heldUntil,
          message: `Username lama Anda (@${clean}) sedang ditahan 14 hari dan dapat langsung dikembalikan.`,
        };
      }
      return {
        status: 'held_locked',
        username: clean,
        heldUntil: mine.usernameCooldownEndsAt,
        message: `Masa tunggu 14 hari masih aktif. Dapat diubah kembali dalam ${formatRemainingCooldown(mine.usernameCooldownEndsAt)}.`,
      };
    }
  }

  const res = await isUsernameReservedOrTaken(clean, callerUserId);
  if (res.taken) {
    return {
      status: 'taken',
      username: clean,
      message: `Username @${clean} sudah digunakan pengguna lain.`,
    };
  }
  if (res.heldByOther) {
    return {
      status: 'held',
      username: clean,
      heldUntil: res.heldUntil,
      message: `Username @${clean} sedang ditahan 14 hari oleh pemilik sebelumnya (${formatRemainingCooldown(res.heldUntil)} lagi).`,
    };
  }

  return {
    status: 'available',
    username: clean,
    message: `Username @${clean} tersedia.`,
  };
}
