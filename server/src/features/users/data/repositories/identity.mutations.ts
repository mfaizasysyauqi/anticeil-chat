import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { isUsernameReservedOrTaken, listActiveHoldsForOwner, loadHoldsMapKv, loadOwnersMapKv, saveHoldsMapKv, saveOwnersMapKv } from './identity.holds';
import { getIdentityChangeStatus, resolveIdentityRecord } from './identity.resolution';
import { ensureIdentityChangeTables } from './identity.tables';
import { IDENTITY_COOLDOWN_MS, IdentityChangeStatus, UserIdentityMetaKv } from '../../domain/entities/identity.types';
import { formatRemainingCooldown } from '../../domain/usecases/format-remaining-cooldown';
import { normalizeFullNameInput, normalizeUsernameInput, splitFullName } from './identity.utils';

export async function updateMyUsername(
  userId: string,
  rawUsername: string,
): Promise<
  | { ok: true; unchanged?: boolean; reverted?: boolean; status: IdentityChangeStatus }
  | { ok: false; status: number; error: string; message: string; cooldownEndsAt?: string | null }
> {
  const cleanNext = normalizeUsernameInput(rawUsername);
  if (!/^[a-z0-9_]{3,32}$/.test(cleanNext)) {
    return {
      ok: false,
      status: 400,
      error: 'INVALID_USERNAME',
      message: 'Username harus 3–32 karakter dan hanya boleh huruf kecil, angka, atau underscore (_).',
    };
  }

  const dbReady = await ensureIdentityChangeTables();
  const rec = await resolveIdentityRecord(userId);
  const currentUsername = normalizeUsernameInput(rec.username);

  if (cleanNext === currentUsername) {
    return { ok: true, unchanged: true, status: await getIdentityChangeStatus(userId) };
  }

  // 1. Ensure username is neither active on another user nor held by another user within 14d
  const takenCheck = await isUsernameReservedOrTaken(cleanNext, rec.userId);
  if (takenCheck.taken) {
    return {
      ok: false,
      status: 409,
      error: 'USERNAME_TAKEN',
      message: `Username @${cleanNext} sudah digunakan oleh akun lain.`,
    };
  }
  if (takenCheck.heldByOther) {
    return {
      ok: false,
      status: 409,
      error: 'USERNAME_HELD',
      message: `Username @${cleanNext} sedang ditahan selama 14 hari oleh pemilik sebelumnya (tersedia dalam ${formatRemainingCooldown(takenCheck.heldUntil)}).`,
    };
  }

  // 2. Check cooldown vs 14-day instant revert to previous held username
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const holdUntilIso = new Date(nowMs + IDENTITY_COOLDOWN_MS).toISOString();

  const cooldownEndMs = rec.usernameLastChangedAt
    ? new Date(rec.usernameLastChangedAt).getTime() + IDENTITY_COOLDOWN_MS
    : 0;
  const cooldownActive = cooldownEndMs > nowMs;

  const ownHold = (await listActiveHoldsForOwner(rec.userId)).find((h) => h.username === cleanNext);
  const isRevert = Boolean(ownHold && ownHold.canRevert);

  if (cooldownActive && !isRevert) {
    const cooldownEndIso = new Date(cooldownEndMs).toISOString();
    const activeRevertHold = (await listActiveHoldsForOwner(rec.userId)).find((h) => h.canRevert);
    const hint = activeRevertHold
      ? ` Anda masih dapat mengembalikan username lama ke @${activeRevertHold.username} sebelum masa tunggu berakhir.`
      : '';
    return {
      ok: false,
      status: 429,
      error: 'USERNAME_COOLDOWN_ACTIVE',
      cooldownEndsAt: cooldownEndIso,
      message: `Anda baru saja mengubah username. Tunggu ${formatRemainingCooldown(cooldownEndIso)} (masa tunggu 14 hari) untuk mengganti ke username baru.${hint}`,
    };
  }

  // 3. Apply transition
  // If reverting back to held previous username (B -> A within 14d):
  // - Keep abandoned username (B) reserved from other users for 14d, with canRevert = false
  //   so the user cannot bounce A <-> B repeatedly before waiting 14d from last change.
  // If normal change (A -> B):
  // - Disable revert on older holds, hold old A for 14d with canRevert = true.
  const holdCanRevert = !isRevert;

  if (dbReady && rec.identityId) {
    await dbQuery(
      `UPDATE "user_identity"
       SET username = $1, "usernameUpdatedAt" = $2, updated = NOW()
       WHERE id = $3`,
      [cleanNext, nowIso, rec.identityId],
    );

    try {
      await dbQuery('UPDATE anticeil_username_holds SET can_revert = FALSE, updated_at = NOW() WHERE owner_user_id = $1', [
        rec.userId,
      ]);
      await dbQuery('DELETE FROM anticeil_username_holds WHERE LOWER(username) = LOWER($1)', [cleanNext]);
      if (currentUsername) {
        await dbQuery(
          `INSERT INTO anticeil_username_holds (username, owner_user_id, held_until, can_revert, created_at, updated_at)
           VALUES ($1, $2, $3, $4, NOW(), NOW())
           ON CONFLICT (username) DO UPDATE SET
             owner_user_id = $2,
             held_until = $3,
             can_revert = $4,
             updated_at = NOW()`,
          [currentUsername, rec.userId, holdUntilIso, holdCanRevert],
        );
      }
    } catch {}
  }

  // Always keep KV synchronized cleanly (supports offline/test mode seamlessly)
  const kvMeta = (await kvGet<UserIdentityMetaKv | null>(`identity_meta_kv_${rec.userId}`, null)) || {
    userId: rec.userId,
  };
  kvMeta.username = cleanNext;
  kvMeta.usernameLastChangedAt = nowIso;
  if (!kvMeta.displayName) kvMeta.displayName = rec.displayName;
  await kvSet(`identity_meta_kv_${rec.userId}`, kvMeta);

  const kvOwners = await loadOwnersMapKv();
  if (currentUsername && kvOwners[currentUsername] === rec.userId) {
    delete kvOwners[currentUsername];
  }
  kvOwners[cleanNext] = rec.userId;
  await saveOwnersMapKv(kvOwners);

  const kvHolds = await loadHoldsMapKv();
  for (const k of Object.keys(kvHolds)) {
    if (kvHolds[k]?.ownerUserId === rec.userId) {
      kvHolds[k] = { ...kvHolds[k], canRevert: false };
    }
  }
  delete kvHolds[cleanNext];
  if (currentUsername) {
    kvHolds[currentUsername] = {
      username: currentUsername,
      ownerUserId: rec.userId,
      heldUntil: holdUntilIso,
      canRevert: holdCanRevert,
      createdAt: nowIso,
    };
  }
  await saveHoldsMapKv(kvHolds);

  return {
    ok: true,
    reverted: isRevert,
    status: await getIdentityChangeStatus(rec.userId),
  };
}

export async function updateMyDisplayName(
  userId: string,
  rawDisplayName: string,
): Promise<
  | { ok: true; unchanged?: boolean; reverted?: boolean; status: IdentityChangeStatus }
  | { ok: false; status: number; error: string; message: string; cooldownEndsAt?: string | null }
> {
  const cleanNext = normalizeFullNameInput(rawDisplayName);
  if (cleanNext.length < 2 || cleanNext.length > 64) {
    return {
      ok: false,
      status: 400,
      error: 'INVALID_DISPLAY_NAME',
      message: 'Nama tampilan harus terdiri dari 2 hingga 64 karakter.',
    };
  }

  const dbReady = await ensureIdentityChangeTables();
  const rec = await resolveIdentityRecord(userId);
  const currentDisplayName = normalizeFullNameInput(rec.displayName);

  if (cleanNext === currentDisplayName) {
    return { ok: true, unchanged: true, status: await getIdentityChangeStatus(userId) };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const holdUntilIso = new Date(nowMs + IDENTITY_COOLDOWN_MS).toISOString();

  const cooldownEndMs = rec.displayNameLastChangedAt
    ? new Date(rec.displayNameLastChangedAt).getTime() + IDENTITY_COOLDOWN_MS
    : 0;
  const cooldownActive = cooldownEndMs > nowMs;

  const isRevert = Boolean(
    rec.displayNameCanRevert &&
      rec.previousDisplayName &&
      cleanNext === normalizeFullNameInput(rec.previousDisplayName) &&
      rec.previousDisplayNameHeldUntil &&
      new Date(rec.previousDisplayNameHeldUntil).getTime() > nowMs,
  );

  if (cooldownActive && !isRevert) {
    const cooldownEndIso = new Date(cooldownEndMs).toISOString();
    const canRevertNote =
      rec.displayNameCanRevert && rec.previousDisplayName
        ? ` Anda masih dapat mengembalikan ke "${rec.previousDisplayName}" dalam masa tunggu ini.`
        : '';
    return {
      ok: false,
      status: 429,
      error: 'DISPLAY_NAME_COOLDOWN_ACTIVE',
      cooldownEndsAt: cooldownEndIso,
      message: `Nama tampilan baru saja diubah. Tunggu ${formatRemainingCooldown(cooldownEndIso)} (masa tunggu 14 hari) untuk mengubah ke nama baru.${canRevertNote}`,
    };
  }

  const { firstName, lastName } = splitFullName(cleanNext);
  const nextCanRevert = !isRevert;
  const nextPrevName = isRevert ? null : currentDisplayName;
  const nextPrevHeldUntil = isRevert ? null : holdUntilIso;

  if (dbReady && rec.identityId) {
    await dbQuery(
      `UPDATE "user_identity"
       SET "firstName" = $1,
           "lastName" = $2,
           "displayNameUpdatedAt" = $3,
           "previousDisplayName" = $4,
           "previousDisplayNameHeldUntil" = $5,
           "displayNameCanRevert" = $6,
           updated = NOW()
       WHERE id = $7`,
      [firstName, lastName, nowIso, nextPrevName, nextPrevHeldUntil, nextCanRevert, rec.identityId],
    );
  }

  const kvMeta = (await kvGet<UserIdentityMetaKv | null>(`identity_meta_kv_${rec.userId}`, null)) || {
    userId: rec.userId,
  };
  kvMeta.displayName = cleanNext;
  kvMeta.displayNameLastChangedAt = nowIso;
  kvMeta.previousDisplayName = nextPrevName;
  kvMeta.previousDisplayNameHeldUntil = nextPrevHeldUntil;
  kvMeta.displayNameCanRevert = nextCanRevert;
  if (!kvMeta.username && rec.username) kvMeta.username = rec.username;
  await kvSet(`identity_meta_kv_${rec.userId}`, kvMeta);

  return {
    ok: true,
    reverted: isRevert,
    status: await getIdentityChangeStatus(rec.userId),
  };
}
