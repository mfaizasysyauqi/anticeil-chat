import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { ensureIdentityChangeTables } from './identity.tables';
import { UsernameHoldEntry } from '../../domain/entities/identity.types';
import { normalizeUsernameInput } from './identity.utils';

const HOLDS_KV_KEY = 'anticeil_username_holds_kv';

const OWNERS_KV_KEY = 'anticeil_username_owners_kv';

export async function loadHoldsMapKv(): Promise<Record<string, UsernameHoldEntry>> {
  const raw = await kvGet<Record<string, UsernameHoldEntry>>(HOLDS_KV_KEY, {});
  return raw && typeof raw === 'object' ? { ...raw } : {};
}

export async function saveHoldsMapKv(map: Record<string, UsernameHoldEntry>): Promise<void> {
  await kvSet(HOLDS_KV_KEY, map);
}

export async function loadOwnersMapKv(): Promise<Record<string, string>> {
  const raw = await kvGet<Record<string, string>>(OWNERS_KV_KEY, {});
  return raw && typeof raw === 'object' ? { ...raw } : {};
}

export async function saveOwnersMapKv(map: Record<string, string>): Promise<void> {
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

export async function listActiveHoldsForOwner(userId: string): Promise<UsernameHoldEntry[]> {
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
