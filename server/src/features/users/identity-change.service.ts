import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';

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

export function normalizeUsernameInput(raw?: string | null): string {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

export function normalizeFullNameInput(raw?: string | null): string {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const clean = normalizeFullNameInput(fullName);
  const spaceIdx = clean.indexOf(' ');
  if (spaceIdx === -1) {
    return { firstName: clean, lastName: '' };
  }
  return {
    firstName: clean.slice(0, spaceIdx),
    lastName: clean.slice(spaceIdx + 1),
  };
}

export function formatRemainingCooldown(targetIso?: string | null): string {
  if (!targetIso) return '';
  const diff = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) return '0 menit';
  const totalMinutes = Math.ceil(diff / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const mins = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days} hari ${hours} jam` : `${days} hari`;
  if (hours > 0) return mins > 0 ? `${hours} jam ${mins} menit` : `${hours} jam`;
  return `${mins} menit`;
}

let identityTablesChecked = false;

export async function ensureIdentityChangeTables(): Promise<boolean> {
  if (identityTablesChecked) return true;
  try {
    await dbQuery(`
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "username" VARCHAR;
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "usernameUpdatedAt" TIMESTAMP WITH TIME ZONE;
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "displayNameUpdatedAt" TIMESTAMP WITH TIME ZONE;
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "previousDisplayName" VARCHAR;
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "previousDisplayNameHeldUntil" TIMESTAMP WITH TIME ZONE;
      ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "displayNameCanRevert" BOOLEAN NOT NULL DEFAULT FALSE;
    `);
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS anticeil_username_holds (
        username VARCHAR(64) PRIMARY KEY,
        owner_user_id VARCHAR(128) NOT NULL,
        held_until TIMESTAMP WITH TIME ZONE NOT NULL,
        can_revert BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_username_holds_owner ON anticeil_username_holds(owner_user_id);
      CREATE INDEX IF NOT EXISTS idx_username_holds_until ON anticeil_username_holds(held_until);
    `);
    identityTablesChecked = true;
    return true;
  } catch {
    return false;
  }
}

const HOLDS_KV_KEY = 'anticeil_username_holds_kv';
const OWNERS_KV_KEY = 'anticeil_username_owners_kv';

async function loadHoldsMapKv(): Promise<Record<string, UsernameHoldEntry>> {
  const raw = await kvGet<Record<string, UsernameHoldEntry>>(HOLDS_KV_KEY, {});
  return raw && typeof raw === 'object' ? { ...raw } : {};
}

async function saveHoldsMapKv(map: Record<string, UsernameHoldEntry>): Promise<void> {
  await kvSet(HOLDS_KV_KEY, map);
}

async function loadOwnersMapKv(): Promise<Record<string, string>> {
  const raw = await kvGet<Record<string, string>>(OWNERS_KV_KEY, {});
  return raw && typeof raw === 'object' ? { ...raw } : {};
}

async function saveOwnersMapKv(map: Record<string, string>): Promise<void> {
  await kvSet(OWNERS_KV_KEY, map);
}

async function getActiveHoldForUsername(cleanUsername: string): Promise<UsernameHoldEntry | null> {
  const dbReady = await ensureIdentityChangeTables();
  const nowMs = Date.now();
  if (dbReady) {
    try {
      const rows = await dbQuery<any>(
        `SELECT username, owner_user_id, held_until, can_revert, created_at
         FROM anticeil_username_holds
         WHERE LOWER(username) = LOWER($1) AND held_until > NOW()
         LIMIT 1`,
        [cleanUsername],
      );
      if (rows[0]) {
        return {
          username: String(rows[0].username).toLowerCase(),
          ownerUserId: String(rows[0].owner_user_id),
          heldUntil: new Date(rows[0].held_until).toISOString(),
          canRevert: Boolean(rows[0].can_revert),
          createdAt: rows[0].created_at ? new Date(rows[0].created_at).toISOString() : new Date().toISOString(),
        };
      }
    } catch {}
  }

  const kvHolds = await loadHoldsMapKv();
  const hit = kvHolds[cleanUsername];
  if (hit && new Date(hit.heldUntil).getTime() > nowMs) {
    return hit;
  }
  return null;
}

async function listActiveHoldsForOwner(userId: string): Promise<UsernameHoldEntry[]> {
  const dbReady = await ensureIdentityChangeTables();
  const nowMs = Date.now();
  const merged = new Map<string, UsernameHoldEntry>();

  if (dbReady) {
    try {
      const rows = await dbQuery<any>(
        `SELECT username, owner_user_id, held_until, can_revert, created_at
         FROM anticeil_username_holds
         WHERE owner_user_id = $1 AND held_until > NOW()
         ORDER BY held_until DESC`,
        [userId],
      );
      for (const r of rows) {
        const key = String(r.username).toLowerCase();
        merged.set(key, {
          username: key,
          ownerUserId: String(r.owner_user_id),
          heldUntil: new Date(r.held_until).toISOString(),
          canRevert: Boolean(r.can_revert),
          createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
        });
      }
    } catch {}
  }

  const kvHolds = await loadHoldsMapKv();
  for (const entry of Object.values(kvHolds)) {
    if (entry?.ownerUserId === userId && new Date(entry.heldUntil).getTime() > nowMs) {
      if (!merged.has(entry.username)) {
        merged.set(entry.username, entry);
      }
    }
  }

  return Array.from(merged.values()).sort(
    (a, b) => new Date(b.heldUntil).getTime() - new Date(a.heldUntil).getTime(),
  );
}

export async function isUsernameReservedOrTaken(
  candidateUsername: string,
  excludeUserId?: string,
): Promise<{ taken: boolean; heldByOther: boolean; heldUntil: string | null }> {
  const clean = normalizeUsernameInput(candidateUsername);
  if (!clean) return { taken: false, heldByOther: false, heldUntil: null };

  const dbReady = await ensureIdentityChangeTables();
  if (dbReady) {
    try {
      const userRows = await dbQuery<{ user_id: string }>(
        `SELECT u.id AS user_id
         FROM "user_identity" ui
         JOIN "user" u ON u."identityId" = ui.id
         WHERE LOWER(ui.username) = LOWER($1)
         LIMIT 1`,
        [clean],
      );
      if (userRows[0] && String(userRows[0].user_id) !== String(excludeUserId || '')) {
        return { taken: true, heldByOther: false, heldUntil: null };
      }
    } catch {}
  }

  const kvOwners = await loadOwnersMapKv();
  if (kvOwners[clean] && kvOwners[clean] !== String(excludeUserId || '')) {
    return { taken: true, heldByOther: false, heldUntil: null };
  }

  const hold = await getActiveHoldForUsername(clean);
  if (hold && hold.ownerUserId !== String(excludeUserId || '')) {
    return { taken: false, heldByOther: true, heldUntil: hold.heldUntil };
  }

  return { taken: false, heldByOther: false, heldUntil: null };
}

interface ResolvedIdentityRow {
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

async function resolveIdentityRecord(userId: string): Promise<ResolvedIdentityRow> {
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
