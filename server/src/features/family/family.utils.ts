import { dbQuery, getDbUserProfile, kvGet } from '../../infrastructure/db';
import { ensureFamilyTables } from './family.profile';
import { ResolvedUserSummary } from './family.types';

export function generatePairCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ATC-${out}`;
}

export function getDatePartsInTimezone(date: Date, timezone: string): { dayKey: string; weekday: number; hhmm: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      weekday: 'short',
    }).formatToParts(date);

    const map: Record<string, string> = {};
    for (const p of parts) {
      map[p.type] = p.value;
    }
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hour = map.hour === '24' ? '00' : map.hour || '00';
    return {
      dayKey: `${map.year}-${map.month}-${map.day}`,
      weekday: weekdayMap[map.weekday] ?? date.getDay(),
      hhmm: `${hour}:${map.minute || '00'}`,
    };
  } catch {
    const iso = date.toISOString();
    return {
      dayKey: iso.slice(0, 10),
      weekday: date.getUTCDay(),
      hhmm: iso.slice(11, 16),
    };
  }
}

export function isTimeInBedtimeWindow(hhmm: string, start: string, end: string): boolean {
  if (start === end) return false;
  if (start < end) {
    return hhmm >= start && hhmm < end;
  }
  // Overnight window e.g. 22:00 -> 06:00
  return hhmm >= start || hhmm < end;
}

export function parseDurationToSeconds(raw?: string | null): number {
  if (!raw || typeof raw !== 'string') return 0;
  const s = raw.trim().toLowerCase();
  if (!s) return 0;

  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) {
    const nums = s.split(':').map((n) => Number(n));
    if (nums.length === 2) return nums[0] * 60 + nums[1];
    if (nums.length === 3) return nums[0] * 3600 + nums[1] * 60 + nums[2];
  }

  let total = 0;
  const hrMatch = s.match(/(\d+)\s*(h|hr|hrs|jam)/);
  const minMatch = s.match(/(\d+)\s*(m|min|mins|menit)/);
  const secMatch = s.match(/(\d+)\s*(s|sec|secs|detik)/);
  if (hrMatch) total += Number(hrMatch[1]) * 3600;
  if (minMatch) total += Number(minMatch[1]) * 60;
  if (secMatch) total += Number(secMatch[1]);
  if (total > 0) return total;

  const plainNum = Number(s.replace(/[^0-9.]/g, ''));
  return Number.isFinite(plainNum) && plainNum > 0 ? Math.round(plainNum * 60) : 0;
}

export async function resolveUserSummaryById(userId: string): Promise<ResolvedUserSummary> {
  if (!userId || userId === 'default-user') {
    return {
      id: userId,
      name: 'Anticeil User',
      username: 'user',
      avatarUrl: null,
      email: null,
    };
  }

  try {
    const rows = await dbQuery<any>(
      `SELECT u.id, u.username, ui.username AS ui_username, ui."firstName", ui."lastName", ui.email, ui."imageUrl", up.avatar_url
       FROM "user" u
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       LEFT JOIN anticeil_user_profiles up ON up.user_id = u.id
       WHERE u.id = $1 OR ui.id = $1
       ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
       LIMIT 1`,
      [userId],
    ).catch(async () => {
      return dbQuery<any>(
        `SELECT u.id, ui."firstName", ui."lastName", ui.email, ui."imageUrl"
         FROM "user" u
         LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
         WHERE u.id = $1 OR ui.id = $1
         LIMIT 1`,
        [userId],
      );
    });

    if (rows && rows[0]) {
      const r = rows[0];
      const fullName = [r.firstName, r.lastName].filter(Boolean).join(' ').trim();
      const rawUsername = String(r.ui_username || r.username || (r.email ? r.email.split('@')[0] : '') || userId).trim();
      return {
        id: r.id,
        name: fullName || `@${rawUsername}`,
        username: rawUsername.startsWith('@') ? rawUsername.slice(1) : rawUsername,
        avatarUrl: r.avatar_url || r.imageUrl || null,
        email: r.email || null,
      };
    }
  } catch {}

  const prof = await getDbUserProfile(userId);
  return {
    id: userId,
    name: prof?.name || userId,
    username: userId.replace(/^@/, ''),
    avatarUrl: null,
    email: prof?.email || null,
  };
}

export async function resolveUserByIdentifier(opts: {
  username?: string;
  inviteCode?: string;
}): Promise<ResolvedUserSummary | null> {
  const cleanCode = String(opts.inviteCode || '').trim().toUpperCase();
  const cleanHandle = String(opts.username || '').trim().replace(/^@/, '').toLowerCase();

  await ensureFamilyTables();

  if (cleanCode) {
    try {
      const rows = await dbQuery<{ user_id: string }>(
        'SELECT user_id FROM anticeil_family_profiles WHERE UPPER(invite_code) = $1 LIMIT 1',
        [cleanCode],
      );
      if (rows?.[0]?.user_id) {
        return resolveUserSummaryById(rows[0].user_id);
      }
    } catch {}

    const legacyLookup = await kvGet<{ userId?: string } | null>(`family_invite_code_${cleanCode}`, null);
    if (legacyLookup?.userId) {
      return resolveUserSummaryById(legacyLookup.userId);
    }

    const kvProfiles = await kvGet<Record<string, any>>('family_profiles_kv', {});
    for (const [uid, p] of Object.entries(kvProfiles || {})) {
      if (String(p?.inviteCode || '').toUpperCase() === cleanCode) {
        return resolveUserSummaryById(uid);
      }
    }
  }

  if (cleanHandle) {
    try {
      const rows = await dbQuery<{ id: string }>(
        `SELECT u.id
         FROM "user" u
         LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
         WHERE LOWER(COALESCE(ui.username, '')) = $1
            OR LOWER(COALESCE(u.username, '')) = $1
            OR LOWER(COALESCE(ui.email, '')) = $1
            OR u.id = $2
         LIMIT 1`,
        [cleanHandle, String(opts.username || '').trim()],
      ).catch(async () => {
        return dbQuery<{ id: string }>(
          `SELECT u.id
           FROM "user" u
           LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE LOWER(COALESCE(ui.email, '')) = $1 OR u.id = $2
           LIMIT 1`,
          [cleanHandle, String(opts.username || '').trim()],
        );
      });
      if (rows?.[0]?.id) {
        return resolveUserSummaryById(rows[0].id);
      }
    } catch {}
  }

  return null;
}

export function nowIsoFallback(): string {
  return new Date().toISOString();
}
