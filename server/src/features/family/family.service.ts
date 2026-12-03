import { dbQuery, getDbUserProfile, kvGet, kvSet } from '../../infrastructure/db';

export interface FamilyScreenTimeConfig {
  enabled: boolean;
  dailyLimitMinutes: number;
  bedtimeEnabled: boolean;
  bedtimeStart: string;
  bedtimeEnd: string;
  allowedDays: number[];
  timezone: string;
}

export interface FamilySpendingCapConfig {
  enabled: boolean;
  monthlyCapIdr: number;
  alertGuardianOnPurchase: boolean;
}

export interface FamilySafeguardsConfig {
  lockSensitiveFilters: boolean;
  blockMatureMedia: boolean;
  blockGraphicMedia: boolean;
  restrictDmsToFriendsOnly: boolean;
  restrictFriendRequests: boolean;
  blockAgeRestrictedCommands: boolean;
  blockNsfwColonies: boolean;
}

export interface FamilyLinkRecord {
  id: string;
  guardianId: string;
  teenId: string;
  initiatedBy: string;
  status: 'pending' | 'active' | 'declined' | 'removed';
  screenTime: FamilyScreenTimeConfig;
  spendingCap: FamilySpendingCapConfig;
  safeguards: FamilySafeguardsConfig;
  pairedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FamilySharedReport {
  id: string;
  reporterTeenId: string;
  category: string;
  targetSummary: string;
  reason: string;
  shareWithGuardian: boolean;
  status: string;
  createdAt: string;
}

export interface ActiveTeenRestrictions {
  isSupervised: boolean;
  guardianCount: number;
  isScreenTimeBlocked: boolean;
  screenTimeReason: string | null;
  screenTimeUnlockLabel: string | null;
  usedMinutesToday: number;
  dailyLimitMinutes: number | null;
  bedtimeRange: { start: string; end: string } | null;
  blockedByGuardianName: string | null;
  spendingCap: {
    enabled: boolean;
    monthlyCapIdr: number | null;
    monthlySpentIdr: number;
    remainingCapIdr: number | null;
  };
  enforcedSafeguards: FamilySafeguardsConfig;
}

export const DEFAULT_SCREEN_TIME: FamilyScreenTimeConfig = {
  enabled: false,
  dailyLimitMinutes: 120,
  bedtimeEnabled: false,
  bedtimeStart: '22:00',
  bedtimeEnd: '06:00',
  allowedDays: [0, 1, 2, 3, 4, 5, 6],
  timezone: 'Asia/Jakarta',
};

export const DEFAULT_SPENDING_CAP: FamilySpendingCapConfig = {
  enabled: false,
  monthlyCapIdr: 250000,
  alertGuardianOnPurchase: true,
};

export const DEFAULT_SAFEGUARDS: FamilySafeguardsConfig = {
  lockSensitiveFilters: false,
  blockMatureMedia: false,
  blockGraphicMedia: false,
  restrictDmsToFriendsOnly: false,
  restrictFriendRequests: false,
  blockAgeRestrictedCommands: false,
  blockNsfwColonies: false,
};

const SETTLED_STATUSES = ['settled', 'paid', 'settlement', 'capture', 'completed'];

let familyTablesReady = false;

export function normalizeScreenTime(raw: any): FamilyScreenTimeConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  const allowedDays: number[] = Array.isArray(obj.allowedDays)
    ? Array.from<number>(
        new Set<number>(
          obj.allowedDays
            .map((d: any) => Number(d))
            .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6),
        ),
      )
    : DEFAULT_SCREEN_TIME.allowedDays;
  const hhmm = (v: any, fb: string) =>
    typeof v === 'string' && /^\d{2}:\d{2}$/.test(v.trim()) ? v.trim() : fb;
  return {
    enabled: Boolean(obj.enabled),
    dailyLimitMinutes: Math.max(15, Math.min(1440, Number(obj.dailyLimitMinutes || DEFAULT_SCREEN_TIME.dailyLimitMinutes))),
    bedtimeEnabled: Boolean(obj.bedtimeEnabled),
    bedtimeStart: hhmm(obj.bedtimeStart, DEFAULT_SCREEN_TIME.bedtimeStart),
    bedtimeEnd: hhmm(obj.bedtimeEnd, DEFAULT_SCREEN_TIME.bedtimeEnd),
    allowedDays,
    timezone: typeof obj.timezone === 'string' && obj.timezone.trim() ? obj.timezone.trim() : DEFAULT_SCREEN_TIME.timezone,
  };
}

export function normalizeSpendingCap(raw: any): FamilySpendingCapConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: Boolean(obj.enabled),
    monthlyCapIdr: Math.max(0, Math.min(100_000_000, Math.round(Number(obj.monthlyCapIdr ?? DEFAULT_SPENDING_CAP.monthlyCapIdr)))),
    alertGuardianOnPurchase: obj.alertGuardianOnPurchase !== false,
  };
}

export function normalizeSafeguards(raw: any): FamilySafeguardsConfig {
  const obj = raw && typeof raw === 'object' ? raw : {};
  return {
    lockSensitiveFilters: Boolean(obj.lockSensitiveFilters),
    blockMatureMedia: Boolean(obj.blockMatureMedia),
    blockGraphicMedia: Boolean(obj.blockGraphicMedia),
    restrictDmsToFriendsOnly: Boolean(obj.restrictDmsToFriendsOnly),
    restrictFriendRequests: Boolean(obj.restrictFriendRequests),
    blockAgeRestrictedCommands: Boolean(obj.blockAgeRestrictedCommands),
    blockNsfwColonies: Boolean(obj.blockNsfwColonies),
  };
}

function generatePairCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ATC-${out}`;
}

export async function ensureFamilyTables(): Promise<boolean> {
  if (familyTablesReady) return true;
  try {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS anticeil_family_profiles (
        user_id VARCHAR(128) PRIMARY KEY,
        invite_code VARCHAR(32) UNIQUE NOT NULL,
        family_tab_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        family_emails_enabled BOOLEAN NOT NULL DEFAULT TRUE,
        last_digest_sent_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS anticeil_family_links (
        id VARCHAR(128) PRIMARY KEY,
        guardian_id VARCHAR(128) NOT NULL,
        teen_id VARCHAR(128) NOT NULL,
        initiated_by VARCHAR(128) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        screen_time_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        spending_cap_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        safeguards_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        paired_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        UNIQUE (guardian_id, teen_id)
      );
      CREATE INDEX IF NOT EXISTS idx_family_links_guardian ON anticeil_family_links(guardian_id);
      CREATE INDEX IF NOT EXISTS idx_family_links_teen ON anticeil_family_links(teen_id);

      CREATE TABLE IF NOT EXISTS anticeil_family_shared_reports (
        id VARCHAR(128) PRIMARY KEY,
        reporter_teen_id VARCHAR(128) NOT NULL,
        category VARCHAR(64) NOT NULL DEFAULT 'other',
        target_summary VARCHAR(256) NOT NULL,
        reason TEXT NOT NULL,
        share_with_guardian BOOLEAN NOT NULL DEFAULT TRUE,
        status VARCHAR(32) NOT NULL DEFAULT 'submitted',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_family_reports_teen ON anticeil_family_shared_reports(reporter_teen_id);
    `);
    familyTablesReady = true;
    return true;
  } catch {
    return false;
  }
}

function getDatePartsInTimezone(date: Date, timezone: string): { dayKey: string; weekday: number; hhmm: string } {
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

function isTimeInBedtimeWindow(hhmm: string, start: string, end: string): boolean {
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

export interface ResolvedUserSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  email: string | null;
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

export interface FamilyProfileRecord {
  userId: string;
  inviteCode: string;
  familyTabEnabled: boolean;
  familyEmailsEnabled: boolean;
  lastDigestSentAt: string | null;
}

export async function ensureFamilyProfile(userId: string): Promise<FamilyProfileRecord> {
  const dbReady = await ensureFamilyTables();
  const legacyKv = await kvGet<any>(`family_center_${userId}`, null);
  const defaultCode = legacyKv?.myInviteCode || generatePairCode();

  if (dbReady) {
    try {
      const existing = await dbQuery<any>(
        'SELECT * FROM anticeil_family_profiles WHERE user_id = $1 LIMIT 1',
        [userId],
      );
      if (existing?.[0]) {
        const r = existing[0];
        return {
          userId: r.user_id,
          inviteCode: r.invite_code,
          familyTabEnabled: r.family_tab_enabled !== false,
          familyEmailsEnabled: r.family_emails_enabled !== false,
          lastDigestSentAt: r.last_digest_sent_at ? new Date(r.last_digest_sent_at).toISOString() : null,
        };
      }

      const tabEnabled = legacyKv?.familyTabEnabled !== false;
      const emailsEnabled = legacyKv?.familyEmailsEnabled !== false;
      await dbQuery(
        `INSERT INTO anticeil_family_profiles (user_id, invite_code, family_tab_enabled, family_emails_enabled)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id) DO NOTHING`,
        [userId, defaultCode, tabEnabled, emailsEnabled],
      );

      // One-time best-effort migration of any legacy resolved KV connections
      if (Array.isArray(legacyKv?.connections)) {
        for (const c of legacyKv.connections) {
          const targetId = c?.targetUserId;
          if (!targetId || targetId === userId) continue;
          const isGuardianTarget = c?.role === 'guardian';
          const guardianId = isGuardianTarget ? targetId : userId;
          const teenId = isGuardianTarget ? userId : targetId;
          await dbQuery(
            `INSERT INTO anticeil_family_links (id, guardian_id, teen_id, initiated_by, status, paired_at)
             VALUES ($1, $2, $3, $4, 'active', NOW())
             ON CONFLICT (guardian_id, teen_id) DO NOTHING`,
            [c.id || `fam_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, guardianId, teenId, userId],
          ).catch(() => {});
        }
      }

      const fresh = await dbQuery<any>(
        'SELECT * FROM anticeil_family_profiles WHERE user_id = $1 LIMIT 1',
        [userId],
      );
      if (fresh?.[0]) {
        return {
          userId: fresh[0].user_id,
          inviteCode: fresh[0].invite_code,
          familyTabEnabled: fresh[0].family_tab_enabled !== false,
          familyEmailsEnabled: fresh[0].family_emails_enabled !== false,
          lastDigestSentAt: fresh[0].last_digest_sent_at ? new Date(fresh[0].last_digest_sent_at).toISOString() : null,
        };
      }
    } catch {}
  }

  const kvProfiles = await kvGet<Record<string, FamilyProfileRecord>>('family_profiles_kv', {});
  if (kvProfiles[userId]) {
    return kvProfiles[userId];
  }
  const created: FamilyProfileRecord = {
    userId,
    inviteCode: defaultCode,
    familyTabEnabled: legacyKv?.familyTabEnabled !== false,
    familyEmailsEnabled: legacyKv?.familyEmailsEnabled !== false,
    lastDigestSentAt: null,
  };
  kvProfiles[userId] = created;
  await kvSet('family_profiles_kv', kvProfiles);
  await kvSet(`family_invite_code_${created.inviteCode}`, { userId, updatedAt: new Date().toISOString() });
  return created;
}

export async function regenerateFamilyInviteCode(userId: string): Promise<string> {
  const dbReady = await ensureFamilyTables();
  await ensureFamilyProfile(userId);
  const newCode = generatePairCode();
  if (dbReady) {
    try {
      await dbQuery(
        'UPDATE anticeil_family_profiles SET invite_code = $2, updated_at = NOW() WHERE user_id = $1',
        [userId, newCode],
      );
    } catch {}
  }
  const kvProfiles = await kvGet<Record<string, FamilyProfileRecord>>('family_profiles_kv', {});
  if (kvProfiles[userId]) {
    kvProfiles[userId].inviteCode = newCode;
    await kvSet('family_profiles_kv', kvProfiles);
  }
  await kvSet(`family_invite_code_${newCode}`, { userId, updatedAt: new Date().toISOString() });
  return newCode;
}

export async function updateFamilyProfileSettings(
  userId: string,
  patch: { familyTabEnabled?: boolean; familyEmailsEnabled?: boolean },
): Promise<FamilyProfileRecord> {
  const dbReady = await ensureFamilyTables();
  const current = await ensureFamilyProfile(userId);
  const next: FamilyProfileRecord = {
    ...current,
    ...(typeof patch.familyTabEnabled === 'boolean' ? { familyTabEnabled: patch.familyTabEnabled } : {}),
    ...(typeof patch.familyEmailsEnabled === 'boolean' ? { familyEmailsEnabled: patch.familyEmailsEnabled } : {}),
  };

  if (dbReady) {
    try {
      await dbQuery(
        `UPDATE anticeil_family_profiles
         SET family_tab_enabled = $2, family_emails_enabled = $3, updated_at = NOW()
         WHERE user_id = $1`,
        [userId, next.familyTabEnabled, next.familyEmailsEnabled],
      );
    } catch {}
  }
  const kvProfiles = await kvGet<Record<string, FamilyProfileRecord>>('family_profiles_kv', {});
  kvProfiles[userId] = next;
  await kvSet('family_profiles_kv', kvProfiles);
  return next;
}

function mapDbLinkRow(r: any): FamilyLinkRecord {
  const parseJson = (val: any) => (typeof val === 'string' ? JSON.parse(val) : val);
  return {
    id: r.id,
    guardianId: r.guardian_id,
    teenId: r.teen_id,
    initiatedBy: r.initiated_by,
    status: r.status,
    screenTime: normalizeScreenTime(parseJson(r.screen_time_json)),
    spendingCap: normalizeSpendingCap(parseJson(r.spending_cap_json)),
    safeguards: normalizeSafeguards(parseJson(r.safeguards_json)),
    pairedAt: r.paired_at ? new Date(r.paired_at).toISOString() : null,
    createdAt: r.created_at ? new Date(r.created_at).toISOString() : new Date().toISOString(),
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : new Date().toISOString(),
  };
}

export async function listFamilyLinksForUser(userId: string): Promise<FamilyLinkRecord[]> {
  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      const rows = await dbQuery<any>(
        `SELECT * FROM anticeil_family_links
         WHERE (guardian_id = $1 OR teen_id = $1) AND status IN ('pending', 'active')
         ORDER BY COALESCE(paired_at, created_at) DESC`,
        [userId],
      );
      if (Array.isArray(rows)) {
        return rows.map(mapDbLinkRow);
      }
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  return (Array.isArray(allKv) ? allKv : []).filter(
    (l) => (l.guardianId === userId || l.teenId === userId) && (l.status === 'pending' || l.status === 'active'),
  );
}

async function saveFamilyLinkRecord(link: FamilyLinkRecord): Promise<void> {
  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      await dbQuery(
        `INSERT INTO anticeil_family_links
          (id, guardian_id, teen_id, initiated_by, status, screen_time_json, spending_cap_json, safeguards_json, paired_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8::jsonb, $9, NOW())
         ON CONFLICT (guardian_id, teen_id) DO UPDATE SET
          id = EXCLUDED.id,
          initiated_by = EXCLUDED.initiated_by,
          status = EXCLUDED.status,
          screen_time_json = EXCLUDED.screen_time_json,
          spending_cap_json = EXCLUDED.spending_cap_json,
          safeguards_json = EXCLUDED.safeguards_json,
          paired_at = EXCLUDED.paired_at,
          updated_at = NOW()`,
        [
          link.id,
          link.guardianId,
          link.teenId,
          link.initiatedBy,
          link.status,
          JSON.stringify(link.screenTime),
          JSON.stringify(link.spendingCap),
          JSON.stringify(link.safeguards),
          link.pairedAt,
        ],
      );
      return;
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  const filtered = (Array.isArray(allKv) ? allKv : []).filter(
    (l) => l.id !== link.id && !(l.guardianId === link.guardianId && l.teenId === link.teenId),
  );
  await kvSet('family_links_kv', [link, ...filtered]);
}

async function deleteOrCancelFamilyLink(linkId: string, userId: string): Promise<FamilyLinkRecord | null> {
  const links = await listFamilyLinksForUser(userId);
  const found = links.find((l) => l.id === linkId);
  if (!found) return null;

  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    try {
      await dbQuery(
        "UPDATE anticeil_family_links SET status = 'removed', updated_at = NOW() WHERE id = $1 AND (guardian_id = $2 OR teen_id = $2)",
        [linkId, userId],
      );
    } catch {}
  }

  const allKv = await kvGet<FamilyLinkRecord[]>('family_links_kv', []);
  const nextKv = (Array.isArray(allKv) ? allKv : []).map((l) =>
    l.id === linkId ? { ...l, status: 'removed' as const, updatedAt: new Date().toISOString() } : l,
  );
  await kvSet('family_links_kv', nextKv);
  return found;
}

export async function pushFamilyNotification(
  io: any,
  opts: {
    userId: string;
    actorId: string;
    actorName: string;
    actorAvatar?: string | null;
    type: string;
    title: string;
    summary: string;
  },
): Promise<void> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const nowIso = new Date().toISOString();
  try {
    await dbQuery(
      `INSERT INTO anticeil_notifications
        (id, user_id, actor_id, actor_name, actor_avatar, type, title, summary, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW())`,
      [id, opts.userId, opts.actorId, opts.actorName, opts.actorAvatar || null, opts.type, opts.title, opts.summary],
    );
  } catch {
    const existing = await kvGet<any[]>(`notifications_kv_${opts.userId}`, []);
    await kvSet(`notifications_kv_${opts.userId}`, [
      {
        id,
        userId: opts.userId,
        actorId: opts.actorId,
        actorName: opts.actorName,
        actorAvatar: opts.actorAvatar || null,
        type: opts.type,
        title: opts.title,
        summary: opts.summary,
        isRead: false,
        createdAt: nowIso,
      },
      ...(Array.isArray(existing) ? existing.slice(0, 49) : []),
    ]);
  }

  try {
    io?.to?.(opts.userId).emit('COMMUNITY_NOTIFICATION', {
      id,
      userId: opts.userId,
      actorId: opts.actorId,
      actorName: opts.actorName,
      actorAvatar: opts.actorAvatar || null,
      type: opts.type,
      title: opts.title,
      summary: opts.summary,
      isRead: false,
      createdAt: nowIso,
    });
    io?.to?.(opts.userId).emit('FAMILY_CENTER_UPDATED', { userId: opts.userId, reason: opts.type });
  } catch {}
}

export async function getTeenMonthlySpendIdr(teenId: string): Promise<number> {
  let dbSum = 0;
  try {
    const rows = await dbQuery<{ total: string | number }>(
      `SELECT COALESCE(SUM(amount), 0)::bigint AS total
       FROM anticeil_billing_transactions
       WHERE user_id = $1
         AND LOWER(status) = ANY($2::text[])
         AND DATE_TRUNC('month', created_at) = DATE_TRUNC('month', NOW())
         AND (
           LOWER(plan_id) LIKE 'shop_%'
           OR id LIKE 'AC-SHP-%'
           OR id LIKE 'AC-GFT-%'
           OR LOWER(plan_id) = 'colony_boost'
           OR id LIKE 'AC-BST-%'
         )`,
      [teenId, SETTLED_STATUSES],
    );
    dbSum = Number(rows?.[0]?.total || 0);
  } catch {}

  if (dbSum > 0) return dbSum;

  try {
    const txKv = await kvGet<any[]>(`billing_transactions_${teenId}`, []);
    const now = new Date();
    const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const kvSum = (Array.isArray(txKv) ? txKv : []).reduce((acc, tx) => {
      const created = String(tx?.createdAt || tx?.created_at || '');
      const status = String(tx?.status || '').toLowerCase();
      const pid = String(tx?.planId || tx?.plan_id || '').toLowerCase();
      const tid = String(tx?.id || '');
      const isNonSub =
        pid.startsWith('shop_') || tid.includes('-SHP-') || tid.includes('-GFT-') || pid === 'colony_boost' || tid.includes('-BST-');
      if (created.startsWith(ym) && SETTLED_STATUSES.includes(status) && isNonSub) {
        return acc + Number(tx?.amount || 0);
      }
      return acc;
    }, 0);
    return Math.max(dbSum, kvSum);
  } catch {
    return dbSum;
  }
}

export async function getTodayScreenTimeMinutes(teenId: string, timezone = 'Asia/Jakarta'): Promise<number> {
  const { dayKey } = getDatePartsInTimezone(new Date(), timezone);
  const val = await kvGet<number>(`family_screentime_usage_${teenId}_${dayKey}`, 0);
  return Math.max(0, Number(val || 0));
}

export async function incrementTodayScreenTimeMinutes(teenId: string, deltaMinutes = 1): Promise<ActiveTeenRestrictions> {
  const restrictions = await computeActiveRestrictionsForTeen(teenId);
  const links = (await listFamilyLinksForUser(teenId)).filter((l) => l.status === 'active' && l.teenId === teenId);
  const tz = links[0]?.screenTime?.timezone || 'Asia/Jakarta';
  const { dayKey } = getDatePartsInTimezone(new Date(), tz);
  const key = `family_screentime_usage_${teenId}_${dayKey}`;
  const current = await kvGet<number>(key, 0);
  if (!restrictions.isScreenTimeBlocked && deltaMinutes > 0 && deltaMinutes <= 10) {
    await kvSet(key, Math.min(1440, Number(current || 0) + deltaMinutes));
  }
  return computeActiveRestrictionsForTeen(teenId);
}

export async function computeActiveRestrictionsForTeen(teenId: string): Promise<ActiveTeenRestrictions> {
  const links = (await listFamilyLinksForUser(teenId)).filter(
    (l) => l.status === 'active' && l.teenId === teenId,
  );

  const mergedSafeguards: FamilySafeguardsConfig = { ...DEFAULT_SAFEGUARDS };
  let isScreenTimeBlocked = false;
  let screenTimeReason: string | null = null;
  let screenTimeUnlockLabel: string | null = null;
  let strictestDailyLimit: number | null = null;
  let strictestBedtime: { start: string; end: string } | null = null;
  let blockedByGuardianId: string | null = null;
  let usedMinutesToday = 0;

  let hasSpendingCap = false;
  let minMonthlyCap: number | null = null;

  for (const link of links) {
    const sg = link.safeguards;
    if (sg.lockSensitiveFilters) mergedSafeguards.lockSensitiveFilters = true;
    if (sg.blockMatureMedia) mergedSafeguards.blockMatureMedia = true;
    if (sg.blockGraphicMedia) mergedSafeguards.blockGraphicMedia = true;
    if (sg.restrictDmsToFriendsOnly) mergedSafeguards.restrictDmsToFriendsOnly = true;
    if (sg.restrictFriendRequests) mergedSafeguards.restrictFriendRequests = true;
    if (sg.blockAgeRestrictedCommands) mergedSafeguards.blockAgeRestrictedCommands = true;
    if (sg.blockNsfwColonies) mergedSafeguards.blockNsfwColonies = true;

    if (link.spendingCap.enabled) {
      hasSpendingCap = true;
      minMonthlyCap = minMonthlyCap === null
        ? link.spendingCap.monthlyCapIdr
        : Math.min(minMonthlyCap, link.spendingCap.monthlyCapIdr);
    }

    if (link.screenTime.enabled) {
      const st = link.screenTime;
      const nowParts = getDatePartsInTimezone(new Date(), st.timezone);
      const minsUsed = await getTodayScreenTimeMinutes(teenId, st.timezone);
      usedMinutesToday = Math.max(usedMinutesToday, minsUsed);
      strictestDailyLimit = strictestDailyLimit === null ? st.dailyLimitMinutes : Math.min(strictestDailyLimit, st.dailyLimitMinutes);

      if (st.allowedDays.length > 0 && !st.allowedDays.includes(nowParts.weekday)) {
        isScreenTimeBlocked = true;
        screenTimeReason = 'Akses Anticeil dinonaktifkan pada hari ini sesuai jadwal Family Center Wali.';
        screenTimeUnlockLabel = 'Hari aktif berikutnya sesuai jadwal';
        blockedByGuardianId = link.guardianId;
      } else if (st.bedtimeEnabled && isTimeInBedtimeWindow(nowParts.hhmm, st.bedtimeStart, st.bedtimeEnd)) {
        isScreenTimeBlocked = true;
        strictestBedtime = { start: st.bedtimeStart, end: st.bedtimeEnd };
        screenTimeReason = `Waktu istirahat aktif (${st.bedtimeStart} – ${st.bedtimeEnd}).`;
        screenTimeUnlockLabel = `Dibuka kembali pukul ${st.bedtimeEnd}`;
        blockedByGuardianId = link.guardianId;
      } else if (minsUsed >= st.dailyLimitMinutes) {
        isScreenTimeBlocked = true;
        screenTimeReason = `Batas waktu layar harian (${st.dailyLimitMinutes} menit/hari) telah tercapai.`;
        screenTimeUnlockLabel = 'Di-reset besok pukul 00:00';
        blockedByGuardianId = link.guardianId;
      }
    }
  }

  const monthlySpentIdr = await getTeenMonthlySpendIdr(teenId);
  const remainingCapIdr =
    hasSpendingCap && minMonthlyCap !== null ? Math.max(0, minMonthlyCap - monthlySpentIdr) : null;
  const blockedByGuardianName = blockedByGuardianId
    ? (await resolveUserSummaryById(blockedByGuardianId)).name
    : null;

  return {
    isSupervised: links.length > 0,
    guardianCount: links.length,
    isScreenTimeBlocked,
    screenTimeReason,
    screenTimeUnlockLabel,
    usedMinutesToday,
    dailyLimitMinutes: strictestDailyLimit,
    bedtimeRange: strictestBedtime,
    blockedByGuardianName,
    spendingCap: {
      enabled: hasSpendingCap,
      monthlyCapIdr: minMonthlyCap,
      monthlySpentIdr,
      remainingCapIdr,
    },
    enforcedSafeguards: mergedSafeguards,
  };
}

export async function clampUserSettingsWithFamilySafeguards(userId: string, settings: any): Promise<any> {
  if (!userId || userId === 'default-user' || userId === 'me') return settings;
  const restrictions = await computeActiveRestrictionsForTeen(userId);
  if (!restrictions.isSupervised) return settings;

  const sg = restrictions.enforcedSafeguards;
  const out = settings && typeof settings === 'object' ? { ...settings } : {};
  const perms = out.permissions && typeof out.permissions === 'object' ? { ...out.permissions } : {};
  const filters = perms.contentFilterSettings && typeof perms.contentFilterSettings === 'object'
    ? { ...perms.contentFilterSettings }
    : {};

  if (sg.lockSensitiveFilters || sg.blockMatureMedia) {
    const targetMode = sg.blockMatureMedia ? 'block' : 'blur';
    const cur = filters.mature || {};
    filters.mature = {
      friends: cur.friends === 'show' || sg.blockMatureMedia ? targetMode : cur.friends || targetMode,
      others: cur.others === 'show' || sg.blockMatureMedia ? targetMode : cur.others || targetMode,
      server: cur.server === 'show' || sg.blockMatureMedia ? targetMode : cur.server || targetMode,
    };
  }
  if (sg.lockSensitiveFilters || sg.blockGraphicMedia) {
    const targetMode = sg.blockGraphicMedia ? 'block' : 'blur';
    const cur = filters.graphic || {};
    filters.graphic = {
      friends: cur.friends === 'show' || sg.blockGraphicMedia ? targetMode : cur.friends || targetMode,
      others: cur.others === 'show' || sg.blockGraphicMedia ? targetMode : cur.others || targetMode,
      server: cur.server === 'show' || sg.blockGraphicMedia ? targetMode : cur.server || targetMode,
    };
  }

  if (sg.restrictDmsToFriendsOnly) {
    perms.allowDmsFromServerMembers = false;
    perms.spamFilterOption = 'non-friends';
    if (perms.colonyDmOverrides && typeof perms.colonyDmOverrides === 'object') {
      const clampedOverrides: Record<string, boolean> = {};
      for (const hubId of Object.keys(perms.colonyDmOverrides)) {
        clampedOverrides[hubId] = false;
      }
      perms.colonyDmOverrides = clampedOverrides;
    }
    if (out.privacy && typeof out.privacy === 'object') {
      out.privacy = { ...out.privacy, allowDmsFromServerMembers: false };
    }
  }

  if (sg.restrictFriendRequests) {
    perms.allowFriendRequestsFrom = {
      ...(perms.allowFriendRequestsFrom || {}),
      everyone: false,
    };
    if (out.privacy && typeof out.privacy === 'object') {
      out.privacy = {
        ...out.privacy,
        allowFriendRequestsFrom: {
          ...(out.privacy.allowFriendRequestsFrom || {}),
          everyone: false,
        },
      };
    }
  }

  if (sg.blockAgeRestrictedCommands) {
    perms.allowAgeRestrictedCommands = false;
    perms.allowAgeRestrictedIos = false;
  }

  perms.contentFilterSettings = filters;
  out.permissions = perms;
  return out;
}

export async function syncGuardianSafeguardsToTeenSettings(teenId: string): Promise<void> {
  const restrictions = await computeActiveRestrictionsForTeen(teenId);
  if (!restrictions.isSupervised) return;

  const dbReady = await ensureFamilyTables();
  let existing: any = {};
  if (dbReady) {
    try {
      const rows = await dbQuery<any>('SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1', [teenId]);
      if (rows?.[0]?.settings) {
        existing = typeof rows[0].settings === 'string' ? JSON.parse(rows[0].settings) : rows[0].settings;
      }
      const next = await clampUserSettingsWithFamilySafeguards(teenId, existing);
      await dbQuery(
        `INSERT INTO anticeil_user_settings (user_id, settings, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (user_id) DO UPDATE SET settings = $2::jsonb, updated_at = NOW()`,
        [teenId, JSON.stringify(next)],
      );
      return;
    } catch {}
  }

  const kvExisting = await kvGet<any>(`user_settings_kv_${teenId}`, {});
  const nextKv = await clampUserSettingsWithFamilySafeguards(teenId, kvExisting);
  await kvSet(`user_settings_kv_${teenId}`, nextKv);
}

export async function checkFamilySpendingCap(
  userId: string,
  amountIdr: number,
  options?: { isSubscription?: boolean },
): Promise<{
  allowed: boolean;
  capIdr?: number;
  spentIdr?: number;
  remainingIdr?: number;
  message?: string;
}> {
  if (!userId || userId === 'default-user' || options?.isSubscription) {
    return { allowed: true };
  }

  const restrictions = await computeActiveRestrictionsForTeen(userId);
  const cap = restrictions.spendingCap;
  if (!cap.enabled || cap.monthlyCapIdr === null) {
    return { allowed: true };
  }

  const nextTotal = cap.monthlySpentIdr + Math.max(0, Number(amountIdr || 0));
  if (nextTotal > cap.monthlyCapIdr) {
    const remaining = Math.max(0, cap.monthlyCapIdr - cap.monthlySpentIdr);
    return {
      allowed: false,
      capIdr: cap.monthlyCapIdr,
      spentIdr: cap.monthlySpentIdr,
      remainingIdr: remaining,
      message: `Pembelian melebihi Batas Pengeluaran Bulanan Family Center (Rp ${cap.monthlyCapIdr.toLocaleString('id-ID')}). Sisa kuota bulan ini: Rp ${remaining.toLocaleString('id-ID')}.`,
    };
  }

  return {
    allowed: true,
    capIdr: cap.monthlyCapIdr,
    spentIdr: cap.monthlySpentIdr,
    remainingIdr: cap.remainingCapIdr ?? undefined,
  };
}

export async function notifyGuardiansOfTeenPurchase(
  io: any,
  teenId: string,
  itemName: string,
  amountLabel: string,
): Promise<void> {
  if (!teenId || teenId === 'default-user') return;
  const links = (await listFamilyLinksForUser(teenId)).filter(
    (l) => l.status === 'active' && l.teenId === teenId && l.spendingCap.alertGuardianOnPurchase,
  );
  if (links.length === 0) return;

  const teenProfile = await resolveUserSummaryById(teenId);
  for (const link of links) {
    await pushFamilyNotification(io, {
      userId: link.guardianId,
      actorId: teenId,
      actorName: teenProfile.name,
      actorAvatar: teenProfile.avatarUrl,
      type: 'family_purchase_alert',
      title: 'Notifikasi Pembelian Remaja',
      summary: `${teenProfile.name} melakukan pembelian "${itemName}" (${amountLabel}).`,
    });
  }
}

export async function formatFamilyStateForUser(userId: string) {
  const profile = await ensureFamilyProfile(userId);
  const rawLinks = await listFamilyLinksForUser(userId);
  const restrictions = await computeActiveRestrictionsForTeen(userId);

  const partnerIds = Array.from(
    new Set(rawLinks.map((l) => (l.guardianId === userId ? l.teenId : l.guardianId))),
  );
  const partnerMap = new Map<string, ResolvedUserSummary>();
  await Promise.all(
    partnerIds.map(async (pid) => {
      partnerMap.set(pid, await resolveUserSummaryById(pid));
    }),
  );

  const teens: any[] = [];
  const guardians: any[] = [];
  const pendingIncoming: any[] = [];
  const pendingOutgoing: any[] = [];
  const connections: any[] = [];

  for (const link of rawLinks) {
    const amGuardian = link.guardianId === userId;
    const partnerId = amGuardian ? link.teenId : link.guardianId;
    const partner = partnerMap.get(partnerId) || {
      id: partnerId,
      name: partnerId,
      username: partnerId,
      avatarUrl: null,
      email: null,
    };
    const pairedDateLabel = link.pairedAt
      ? new Date(link.pairedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
      : new Date(link.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

    if (link.status === 'active') {
      const monthlySpentIdr = amGuardian ? await getTeenMonthlySpendIdr(link.teenId) : restrictions.spendingCap.monthlySpentIdr;
      const usedMinutesToday = amGuardian
        ? await getTodayScreenTimeMinutes(link.teenId, link.screenTime.timezone)
        : restrictions.usedMinutesToday;

      const entry = {
        id: link.id,
        targetUserId: partner.id,
        name: partner.name,
        username: partner.username,
        avatarUrl: partner.avatarUrl,
        role: amGuardian ? ('teen' as const) : ('guardian' as const),
        pairedAt: pairedDateLabel,
        pairedAtIso: link.pairedAt || link.createdAt,
        screenTime: link.screenTime,
        spendingCap: link.spendingCap,
        safeguards: link.safeguards,
        monthlySpentIdr,
        usedMinutesToday,
      };
      connections.push(entry);
      if (amGuardian) {
        teens.push(entry);
      } else {
        guardians.push(entry);
      }
    } else if (link.status === 'pending') {
      const pendingEntry = {
        id: link.id,
        partnerId: partner.id,
        name: partner.name,
        username: partner.username,
        avatarUrl: partner.avatarUrl,
        requestedRole: amGuardian ? ('teen' as const) : ('guardian' as const),
        initiatedByMe: link.initiatedBy === userId,
        createdAt: link.createdAt,
      };
      if (link.initiatedBy === userId) {
        pendingOutgoing.push(pendingEntry);
      } else {
        pendingIncoming.push(pendingEntry);
      }
    }
  }

  return {
    myInviteCode: profile.inviteCode,
    familyTabEnabled: profile.familyTabEnabled,
    familyEmailsEnabled: profile.familyEmailsEnabled,
    lastDigestSentAt: profile.lastDigestSentAt,
    teens,
    guardians,
    connections,
    pendingIncoming,
    pendingOutgoing,
    activeRestrictions: restrictions,
  };
}

export async function initiateFamilyConnection(opts: {
  callerId: string;
  username?: string;
  inviteCode?: string;
  role: 'teen' | 'guardian';
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string; link?: FamilyLinkRecord; autoAccepted?: boolean }> {
  const { callerId, username, inviteCode, role, io } = opts;
  await ensureFamilyProfile(callerId);

  const target = await resolveUserByIdentifier({ username, inviteCode });
  if (!target) {
    return {
      ok: false,
      status: 404,
      error: inviteCode
        ? 'Kode pairing Family Center tidak ditemukan. Pastikan kode benar.'
        : 'Pengguna tidak ditemukan. Periksa kembali @username atau email Anticeil mereka.',
    };
  }

  if (target.id === callerId) {
    return { ok: false, status: 400, error: 'Anda tidak dapat menghubungkan akun Anda sendiri.' };
  }

  const guardianId = role === 'guardian' ? target.id : callerId;
  const teenId = role === 'guardian' ? callerId : target.id;

  const guardianLinks = (await listFamilyLinksForUser(guardianId)).filter(
    (l) => l.guardianId === guardianId && l.status === 'active',
  );
  if (guardianLinks.length >= 8) {
    return {
      ok: false,
      status: 400,
      error: 'Wali sudah mencapai batas maksimal 8 remaja terhubung.',
    };
  }

  const existingLinks = await listFamilyLinksForUser(callerId);
  const duplicate = existingLinks.find(
    (l) => l.guardianId === guardianId && l.teenId === teenId,
  );
  if (duplicate) {
    if (duplicate.status === 'active') {
      return { ok: false, status: 409, error: 'Akun keluarga ini sudah terhubung.' };
    }
    if (duplicate.status === 'pending' && duplicate.initiatedBy !== callerId) {
      // Mutual intent: if the other user already requested this exact pair, auto-accept!
      const accepted: FamilyLinkRecord = {
        ...duplicate,
        status: 'active',
        pairedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveFamilyLinkRecord(accepted);
      const callerInfo = await resolveUserSummaryById(callerId);
      await pushFamilyNotification(io, {
        userId: target.id,
        actorId: callerId,
        actorName: callerInfo.name,
        actorAvatar: callerInfo.avatarUrl,
        type: 'family_connection_accepted',
        title: 'Koneksi Family Center Aktif',
        summary: `${callerInfo.name} dan Anda kini terhubung di Family Center.`,
      });
      await pushFamilyNotification(io, {
        userId: callerId,
        actorId: target.id,
        actorName: target.name,
        actorAvatar: target.avatarUrl,
        type: 'family_connection_accepted',
        title: 'Koneksi Family Center Aktif',
        summary: `Anda dan ${target.name} kini terhubung di Family Center.`,
      });
      return { ok: true, link: accepted, autoAccepted: true };
    }
    return { ok: false, status: 409, error: 'Permintaan koneksi sudah dikirim dan sedang menunggu persetujuan.' };
  }

  await ensureFamilyProfile(target.id);
  const nowIso = new Date().toISOString();
  const link: FamilyLinkRecord = {
    id: `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    guardianId,
    teenId,
    initiatedBy: callerId,
    status: 'pending',
    screenTime: { ...DEFAULT_SCREEN_TIME },
    spendingCap: { ...DEFAULT_SPENDING_CAP },
    safeguards: { ...DEFAULT_SAFEGUARDS },
    pairedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveFamilyLinkRecord(link);

  const callerInfo = await resolveUserSummaryById(callerId);
  await pushFamilyNotification(io, {
    userId: target.id,
    actorId: callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_request',
    title: 'Permintaan Family Center Baru',
    summary:
      role === 'teen'
        ? `${callerInfo.name} mengundang Anda untuk terhubung sebagai Remaja di Family Center.`
        : `${callerInfo.name} mengundang Anda menjadi Wali Family Center mereka.`,
  });

  return { ok: true, link, autoAccepted: false };
}

export async function respondToFamilyRequest(opts: {
  callerId: string;
  linkId: string;
  action: 'accept' | 'decline' | 'cancel';
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const { callerId, linkId, action, io } = opts;
  const links = await listFamilyLinksForUser(callerId);
  const link = links.find((l) => l.id === linkId);
  if (!link) {
    return { ok: false, status: 404, error: 'Permintaan koneksi tidak ditemukan.' };
  }

  const otherId = link.guardianId === callerId ? link.teenId : link.guardianId;
  const callerInfo = await resolveUserSummaryById(callerId);

  if (action === 'cancel') {
    if (link.initiatedBy !== callerId) {
      return { ok: false, status: 403, error: 'Hanya pengirim yang dapat membatalkan permintaan.' };
    }
    await deleteOrCancelFamilyLink(linkId, callerId);
    io?.to?.(otherId).emit('FAMILY_CENTER_UPDATED', { userId: otherId, reason: 'cancelled' });
    return { ok: true };
  }

  if (link.status !== 'pending' || link.initiatedBy === callerId) {
    return { ok: false, status: 400, error: 'Permintaan tidak valid atau menunggu pihak lain.' };
  }

  if (action === 'decline') {
    const declined: FamilyLinkRecord = {
      ...link,
      status: 'declined',
      updatedAt: new Date().toISOString(),
    };
    await saveFamilyLinkRecord(declined);
    await pushFamilyNotification(io, {
      userId: otherId,
      actorId: callerId,
      actorName: callerInfo.name,
      actorAvatar: callerInfo.avatarUrl,
      type: 'family_connection_declined',
      title: 'Permintaan Family Center Ditolak',
      summary: `${callerInfo.name} menolak permintaan koneksi Family Center.`,
    });
    return { ok: true };
  }

  // Accept
  const activeGuardianTeens = (await listFamilyLinksForUser(link.guardianId)).filter(
    (l) => l.guardianId === link.guardianId && l.status === 'active',
  );
  if (activeGuardianTeens.length >= 8) {
    return { ok: false, status: 400, error: 'Batas maksimal 8 remaja aktif untuk wali ini sudah penuh.' };
  }

  const active: FamilyLinkRecord = {
    ...link,
    status: 'active',
    pairedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveFamilyLinkRecord(active);
  await syncGuardianSafeguardsToTeenSettings(link.teenId);
  await pushFamilyNotification(io, {
    userId: otherId,
    actorId: callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_accepted',
    title: 'Family Center Terhubung',
    summary: `${callerInfo.name} menyetujui koneksi Family Center.`,
  });
  return { ok: true };
}

export async function removeFamilyConnection(opts: {
  callerId: string;
  connectionId: string;
  io?: any;
}): Promise<{ ok: boolean; error?: string }> {
  const removed = await deleteOrCancelFamilyLink(opts.connectionId, opts.callerId);
  if (!removed) {
    return { ok: false, error: 'Koneksi tidak ditemukan.' };
  }
  const otherId = removed.guardianId === opts.callerId ? removed.teenId : removed.guardianId;
  const callerInfo = await resolveUserSummaryById(opts.callerId);
  await syncGuardianSafeguardsToTeenSettings(removed.teenId);
  await pushFamilyNotification(opts.io, {
    userId: otherId,
    actorId: opts.callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_removed',
    title: 'Koneksi Family Center Diputus',
    summary: `${callerInfo.name} memutuskan koneksi Family Center.`,
  });
  return { ok: true };
}

export async function updateTeenControlsByGuardian(opts: {
  guardianId: string;
  teenId: string;
  screenTime?: Partial<FamilyScreenTimeConfig>;
  spendingCap?: Partial<FamilySpendingCapConfig>;
  safeguards?: Partial<FamilySafeguardsConfig>;
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string; link?: FamilyLinkRecord }> {
  const links = await listFamilyLinksForUser(opts.guardianId);
  const link = links.find(
    (l) => l.status === 'active' && l.guardianId === opts.guardianId && l.teenId === opts.teenId,
  );
  if (!link) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki akses wali aktif untuk remaja ini.',
    };
  }

  const next: FamilyLinkRecord = {
    ...link,
    screenTime: opts.screenTime ? normalizeScreenTime({ ...link.screenTime, ...opts.screenTime }) : link.screenTime,
    spendingCap: opts.spendingCap ? normalizeSpendingCap({ ...link.spendingCap, ...opts.spendingCap }) : link.spendingCap,
    safeguards: opts.safeguards ? normalizeSafeguards({ ...link.safeguards, ...opts.safeguards }) : link.safeguards,
    updatedAt: new Date().toISOString(),
  };

  await saveFamilyLinkRecord(next);
  await syncGuardianSafeguardsToTeenSettings(opts.teenId);

  const guardianInfo = await resolveUserSummaryById(opts.guardianId);
  await pushFamilyNotification(opts.io, {
    userId: opts.teenId,
    actorId: opts.guardianId,
    actorName: guardianInfo.name,
    actorAvatar: guardianInfo.avatarUrl,
    type: 'family_controls_updated',
    title: 'Pengaturan Family Center Diperbarui',
    summary: `${guardianInfo.name} memperbarui pengaturan Waktu Layar, Batas Belanja, atau Pengamanan Akun Anda.`,
  });
  opts.io?.to?.(opts.guardianId).emit('FAMILY_CENTER_UPDATED', { userId: opts.guardianId, reason: 'controls_updated' });

  return { ok: true, link: next };
}

export async function createSharedSafetyReport(opts: {
  teenId: string;
  category: string;
  targetSummary: string;
  reason: string;
  shareWithGuardian: boolean;
  io?: any;
}): Promise<FamilySharedReport> {
  const dbReady = await ensureFamilyTables();
  const report: FamilySharedReport = {
    id: `frep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    reporterTeenId: opts.teenId,
    category: String(opts.category || 'other').slice(0, 64),
    targetSummary: String(opts.targetSummary || '').trim().slice(0, 256),
    reason: String(opts.reason || '').trim().slice(0, 1000),
    shareWithGuardian: Boolean(opts.shareWithGuardian),
    status: 'submitted',
    createdAt: new Date().toISOString(),
  };

  if (dbReady) {
    try {
      await dbQuery(
        `INSERT INTO anticeil_family_shared_reports
          (id, reporter_teen_id, category, target_summary, reason, share_with_guardian, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          report.id,
          report.reporterTeenId,
          report.category,
          report.targetSummary,
          report.reason,
          report.shareWithGuardian,
          report.status,
        ],
      );
    } catch {}
  } else {
    const existing = await kvGet<FamilySharedReport[]>(`family_reports_kv_${opts.teenId}`, []);
    await kvSet(`family_reports_kv_${opts.teenId}`, [report, ...(Array.isArray(existing) ? existing : [])]);
  }

  if (report.shareWithGuardian) {
    const teenInfo = await resolveUserSummaryById(opts.teenId);
    const links = (await listFamilyLinksForUser(opts.teenId)).filter(
      (l) => l.status === 'active' && l.teenId === opts.teenId,
    );
    for (const l of links) {
      await pushFamilyNotification(opts.io, {
        userId: l.guardianId,
        actorId: opts.teenId,
        actorName: teenInfo.name,
        actorAvatar: teenInfo.avatarUrl,
        type: 'family_safety_report_shared',
        title: 'Laporan Keamanan Dibagikan Remaja',
        summary: `${teenInfo.name} membagikan laporan (${report.category}): ${report.targetSummary}`,
      });
    }
  }

  return report;
}

export async function getFamilyMemberActivity(opts: {
  callerId: string;
  targetMemberId: string;
  days?: number;
}) {
  const { callerId, targetMemberId } = opts;
  const days = Math.min(30, Math.max(1, Number(opts.days || 7)));

  if (callerId !== targetMemberId) {
    const links = await listFamilyLinksForUser(callerId);
    const allowed = links.some(
      (l) => l.status === 'active' && l.guardianId === callerId && l.teenId === targetMemberId,
    );
    if (!allowed) {
      return { ok: false as const, status: 403, error: 'Anda tidak memiliki izin melihat ringkasan aktivitas akun ini.' };
    }
  }

  await ensureFamilyTables();
  const sinceIso = new Date(Date.now() - days * 86_400_000).toISOString();
  const targetUser = await resolveUserSummaryById(targetMemberId);
  const targetLinks = await listFamilyLinksForUser(targetMemberId);
  const isGuardianViewing = callerId !== targetMemberId;
  const matchedLink = isGuardianViewing
    ? targetLinks.find((l) => l.status === 'active' && l.guardianId === callerId && l.teenId === targetMemberId)
    : targetLinks.find((l) => l.status === 'active' && l.teenId === targetMemberId);

  let newFriends: any[] = [];
  let colonies: any[] = [];
  const peerMap = new Map<string, any>();
  let totalCallsCount = 0;
  let dmVoiceMinutes = 0;
  let colonyVoiceMinutes = 0;
  let purchases: any[] = [];
  let giftsReceived: any[] = [];
  let sharedReports: FamilySharedReport[] = [];

  // 1. New Friends (last N days)
  try {
    const fRows = await dbQuery<any>(
      `SELECT friend_id, friend_name, friend_username, friend_avatar, created_at
       FROM anticeil_friends
       WHERE user_id = $1 AND created_at >= $2::timestamptz
       ORDER BY created_at DESC LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    newFriends = fRows.map((r) => ({
      id: r.friend_id,
      name: r.friend_name,
      username: r.friend_username || r.friend_id,
      avatarUrl: r.friend_avatar || null,
      addedAt: r.created_at ? new Date(r.created_at).toISOString() : nowIsoFallback(),
    }));
  } catch {
    const kvF = await kvGet<any[]>(`community_friends_${targetMemberId}`, []);
    newFriends = (Array.isArray(kvF) ? kvF : [])
      .filter((f) => !f.createdAt || f.createdAt >= sinceIso)
      .slice(0, 30)
      .map((f) => ({
        id: f.friendId || f.id,
        name: f.friendName || f.name || f.id,
        username: f.friendUsername || f.username || f.friendId || f.id,
        avatarUrl: f.friendAvatar || f.avatar || null,
        addedAt: f.createdAt || sinceIso,
      }));
  }

  // 2. Colonies Joined / Active
  try {
    const cRows = await dbQuery<any>(
      `SELECT h.id, h.name, h.icon_url, h.color, h.initials, m.joined_at,
              (SELECT COUNT(*)::int FROM anticeil_community_members cm WHERE cm.hub_id = h.id) AS members_count,
              (SELECT COUNT(*)::int FROM anticeil_community_messages msg
               INNER JOIN anticeil_community_channels ch ON ch.id = msg.channel_id
               WHERE ch.hub_id = h.id AND msg.sender_id = $1 AND msg.created_at >= $2::timestamptz) AS recent_messages
       FROM anticeil_community_members m
       INNER JOIN anticeil_community_hubs h ON h.id = m.hub_id
       WHERE m.user_id = $1 AND h.id != 'anticeil'
       ORDER BY recent_messages DESC, m.joined_at DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    colonies = cRows.map((r) => ({
      id: r.id,
      name: r.name,
      iconUrl: r.icon_url || null,
      color: r.color || null,
      initials: r.initials || String(r.name || 'C').slice(0, 2).toUpperCase(),
      membersCount: Number(r.members_count || 1),
      recentMessageCount: Number(r.recent_messages || 0),
      joinedAt: r.joined_at ? new Date(r.joined_at).toISOString() : null,
      isRecentJoin: Boolean(r.joined_at && new Date(r.joined_at).toISOString() >= sinceIso),
    }));
  } catch {
    const kvHubs = await kvGet<any[]>('colony_hubs_kv', []);
    const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
    colonies = (Array.isArray(kvHubs) ? kvHubs : [])
      .filter((h) => h?.id && h.id !== 'anticeil' && (h.ownerId === targetMemberId || kvMem?.[h.id]?.[targetMemberId]))
      .slice(0, 30)
      .map((h) => ({
        id: h.id,
        name: h.name || h.id,
        iconUrl: h.iconUrl || null,
        color: h.color || null,
        initials: h.initials || String(h.name || 'C').slice(0, 2).toUpperCase(),
        membersCount: Math.max(Object.keys(kvMem?.[h.id] || {}).length, 1),
        recentMessageCount: 0,
        joinedAt: h.createdAt || null,
        isRecentJoin: Boolean(h.createdAt && h.createdAt >= sinceIso),
      }));
  }

  // 3. Users Messaged or Called (STRICTLY metadata: ZERO message content queried!)
  try {
    const msgMetaRows = await dbQuery<any>(
      `SELECT channel_id, COUNT(*)::int AS msg_count, MAX(created_at) AS last_at
       FROM anticeil_community_messages
       WHERE sender_id = $1
         AND channel_id LIKE 'dm-%'
         AND created_at >= $2::timestamptz
       GROUP BY channel_id
       ORDER BY last_at DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );

    const peerIdsToResolve = new Set<string>();
    const channelEntries: Array<{ peerId: string; msgCount: number; lastAt: string }> = [];
    for (const row of msgMetaRows) {
      const chId = String(row.channel_id || '');
      const rest = chId.startsWith('dm-') ? chId.slice(3) : chId;
      // Extract the other participant id from dm-<idA>-<idB> when possible
      let peerId = rest;
      if (rest.includes(`${targetMemberId}-`)) {
        peerId = rest.replace(`${targetMemberId}-`, '');
      } else if (rest.endsWith(`-${targetMemberId}`)) {
        peerId = rest.slice(0, rest.length - targetMemberId.length - 1);
      } else {
        const parts = rest.split('-').filter(Boolean);
        peerId = parts.find((p) => p !== targetMemberId) || parts[0] || chId;
      }
      if (peerId && peerId !== targetMemberId) {
        peerIdsToResolve.add(peerId);
        channelEntries.push({
          peerId,
          msgCount: Number(row.msg_count || 0),
          lastAt: row.last_at ? new Date(row.last_at).toISOString() : sinceIso,
        });
      }
    }

    for (const ce of channelEntries) {
      const prev = peerMap.get(ce.peerId) || {
        peerId: ce.peerId,
        name: ce.peerId,
        username: ce.peerId,
        avatarUrl: null,
        messageCount: 0,
        callCount: 0,
        callMinutes: 0,
        lastInteractionAt: ce.lastAt,
      };
      prev.messageCount += ce.msgCount;
      if (ce.lastAt > prev.lastInteractionAt) prev.lastInteractionAt = ce.lastAt;
      peerMap.set(ce.peerId, prev);
    }

    await Promise.all(
      Array.from(peerIdsToResolve).map(async (pid) => {
        const u = await resolveUserSummaryById(pid);
        const cur = peerMap.get(pid);
        if (cur) {
          cur.name = u.name;
          cur.username = u.username;
          cur.avatarUrl = u.avatarUrl;
        }
      }),
    );
  } catch {}

  // 4. Call Logs + Voice/Video Minutes
  try {
    const callRows = await dbQuery<any>(
      `SELECT id, peer_id, peer_name, peer_avatar, duration, is_dm, is_video, colony_id, hub_name, COALESCE(timestamp, created_at) AS at
       FROM anticeil_call_logs
       WHERE user_id = $1 AND COALESCE(timestamp, created_at) >= $2::timestamptz
       ORDER BY COALESCE(timestamp, created_at) DESC
       LIMIT 100`,
      [targetMemberId, sinceIso],
    );
    totalCallsCount = callRows.length;
    for (const c of callRows) {
      const secs = parseDurationToSeconds(c.duration);
      const mins = secs > 0 ? Math.max(1, Math.round(secs / 60)) : 0;
      if (c.is_dm === false || c.colony_id) {
        colonyVoiceMinutes += mins;
      } else {
        dmVoiceMinutes += mins;
      }
      const pid = String(c.peer_id || c.peer_name || '');
      if (pid && c.is_dm !== false) {
        const atIso = c.at ? new Date(c.at).toISOString() : sinceIso;
        const prev = peerMap.get(pid) || {
          peerId: pid,
          name: c.peer_name || pid,
          username: pid,
          avatarUrl: c.peer_avatar || null,
          messageCount: 0,
          callCount: 0,
          callMinutes: 0,
          lastInteractionAt: atIso,
        };
        prev.callCount += 1;
        prev.callMinutes += mins;
        if (!prev.avatarUrl && c.peer_avatar) prev.avatarUrl = c.peer_avatar;
        if (atIso > prev.lastInteractionAt) prev.lastInteractionAt = atIso;
        peerMap.set(pid, prev);
      }
    }
  } catch {
    const kvCalls = await kvGet<any[]>('colony_call_logs_kv', []);
    for (const c of Array.isArray(kvCalls) ? kvCalls : []) {
      if (c?.userId !== targetMemberId) continue;
      const atIso = c.timestamp || c.createdAt || sinceIso;
      if (atIso < sinceIso) continue;
      totalCallsCount += 1;
      const mins = c.duration ? Math.max(1, Math.round(parseDurationToSeconds(c.duration) / 60)) : 0;
      if (c.isDm === false || c.colonyId) colonyVoiceMinutes += mins;
      else dmVoiceMinutes += mins;
    }
  }

  // 5. Purchases (Billing + Shop Dew items in window)
  try {
    const txRows = await dbQuery<any>(
      `SELECT id, plan_id, description, amount, currency, status, payment_type, created_at
       FROM anticeil_billing_transactions
       WHERE user_id = $1
         AND LOWER(status) = ANY($2::text[])
         AND created_at >= $3::timestamptz
       ORDER BY created_at DESC
       LIMIT 50`,
      [targetMemberId, SETTLED_STATUSES, sinceIso],
    );
    for (const tx of txRows) {
      purchases.push({
        id: tx.id,
        title: tx.description,
        planId: tx.plan_id,
        amount: Number(tx.amount || 0),
        currency: tx.currency || 'IDR',
        isSubscription:
          !String(tx.plan_id || '').toLowerCase().startsWith('shop_') &&
          !String(tx.id || '').includes('-SHP-') &&
          !String(tx.id || '').includes('-GFT-') &&
          String(tx.plan_id || '').toLowerCase() !== 'colony_boost',
        purchasedAt: tx.created_at ? new Date(tx.created_at).toISOString() : sinceIso,
      });
    }
  } catch {}

  try {
    const txKv = await kvGet<any[]>(`billing_transactions_${targetMemberId}`, []);
    for (const tx of Array.isArray(txKv) ? txKv : []) {
      const pAt = tx?.createdAt ? new Date(tx.createdAt).toISOString() : null;
      const status = String(tx?.status || '').toLowerCase();
      if (pAt && pAt >= sinceIso && SETTLED_STATUSES.includes(status) && !purchases.some((p) => p.id === tx.id)) {
        purchases.push({
          id: tx.id,
          title: tx.description || tx.planId,
          planId: tx.planId,
          amount: Number(tx.amount || 0),
          currency: tx.currency || 'IDR',
          isSubscription:
            !String(tx.planId || '').toLowerCase().startsWith('shop_') &&
            !String(tx.id || '').includes('-SHP-') &&
            !String(tx.id || '').includes('-GFT-') &&
            String(tx.planId || '').toLowerCase() !== 'colony_boost',
          purchasedAt: pAt,
        });
      }
    }
  } catch {}

  try {
    const shopInv = await kvGet<any[]>(`community_shop_inventory_${targetMemberId}`, []);
    for (const item of Array.isArray(shopInv) ? shopInv : []) {
      const pAt = item?.purchasedAt ? new Date(item.purchasedAt).toISOString() : null;
      if (pAt && pAt >= sinceIso && !purchases.some((p) => p.id === item.transactionId)) {
        const isDew = Boolean(item.priceDew || item.priceOrbs) && !item.priceIdr;
        purchases.push({
          id: item.transactionId || item.id,
          title: item.name || item.id,
          planId: `shop_${item.id}`,
          amount: isDew ? Number(item.priceDew || item.priceOrbs || 0) : Number(item.priceIdr || 0),
          currency: isDew ? 'DEW' : 'IDR',
          isSubscription: false,
          purchasedAt: pAt,
        });
      }
    }
  } catch {}
  purchases.sort((a, b) => (b.purchasedAt > a.purchasedAt ? 1 : -1));

  // 6. Gifts Received (last N days)
  try {
    const giftRows = await dbQuery<any>(
      `SELECT g.id, g.type, g.title, g.sender_user_id, g.redeemed_at, g.created_at,
              ui."firstName", ui."lastName", u.username
       FROM anticeil_gifts g
       LEFT JOIN "user" u ON u.id = g.sender_user_id
       LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
       WHERE g.recipient_user_id = $1
         AND COALESCE(g.redeemed_at, g.created_at) >= $2::timestamptz
       ORDER BY COALESCE(g.redeemed_at, g.created_at) DESC
       LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    giftsReceived = giftRows.map((g) => ({
      id: g.id,
      title: g.title,
      type: g.type,
      senderName:
        [g.firstName, g.lastName].filter(Boolean).join(' ').trim() ||
        (g.username ? `@${g.username}` : 'Teman Anticeil'),
      receivedAt: (g.redeemed_at || g.created_at)
        ? new Date(g.redeemed_at || g.created_at).toISOString()
        : sinceIso,
    }));
  } catch {
    const kvGifts = await kvGet<any[]>(`billing_gifts_${targetMemberId}`, []);
    giftsReceived = (Array.isArray(kvGifts) ? kvGifts : [])
      .filter((g) => !g.createdAt || g.createdAt >= sinceIso)
      .slice(0, 30)
      .map((g) => ({
        id: g.id,
        title: g.title || g.name || 'Hadiah Anticeil',
        type: g.type || 'shop',
        senderName: g.senderName || 'Teman Anticeil',
        receivedAt: g.receivedAt || g.createdAt || sinceIso,
      }));
  }

  // 7. Shared Safety Reports
  try {
    const repRows = await dbQuery<any>(
      `SELECT * FROM anticeil_family_shared_reports
       WHERE reporter_teen_id = $1 AND share_with_guardian = TRUE AND created_at >= $2::timestamptz
       ORDER BY created_at DESC LIMIT 30`,
      [targetMemberId, sinceIso],
    );
    sharedReports = repRows.map((r) => ({
      id: r.id,
      reporterTeenId: r.reporter_teen_id,
      category: r.category,
      targetSummary: r.target_summary,
      reason: r.reason,
      shareWithGuardian: Boolean(r.share_with_guardian),
      status: r.status || 'submitted',
      createdAt: r.created_at ? new Date(r.created_at).toISOString() : sinceIso,
    }));
  } catch {
    const kvReps = await kvGet<FamilySharedReport[]>(`family_reports_kv_${targetMemberId}`, []);
    sharedReports = (Array.isArray(kvReps) ? kvReps : []).filter(
      (r) => r.shareWithGuardian && r.createdAt >= sinceIso,
    );
  }

  const messagedOrCalled = Array.from(peerMap.values()).sort((a, b) =>
    b.lastInteractionAt > a.lastInteractionAt ? 1 : -1,
  );
  const restrictions = await computeActiveRestrictionsForTeen(targetMemberId);
  const totalSpentIdr = purchases
    .filter((p) => p.currency === 'IDR')
    .reduce((acc, p) => acc + Number(p.amount || 0), 0);

  return {
    ok: true as const,
    member: targetUser,
    days,
    sinceIso,
    isGuardianView: isGuardianViewing,
    transparentNotice:
      'Ringkasan aktivitas ini ditampilkan identik antara Wali dan Remaja. Isi pesan teks, rekaman suara, dan panggilan tidak pernah ditampilkan.',
    controls: matchedLink
      ? {
          linkId: matchedLink.id,
          screenTime: matchedLink.screenTime,
          spendingCap: matchedLink.spendingCap,
          safeguards: matchedLink.safeguards,
        }
      : null,
    activeRestrictions: restrictions,
    totals: {
      newFriendsCount: newFriends.length,
      activeColoniesCount: colonies.length,
      messagedOrCalledCount: messagedOrCalled.length,
      voiceVideoMinutes: dmVoiceMinutes + colonyVoiceMinutes,
      dmVoiceMinutes,
      colonyVoiceMinutes,
      totalCallsCount,
      totalPurchasesCount: purchases.length,
      totalSpentIdr,
      monthlySpentIdr: restrictions.spendingCap.monthlySpentIdr,
      giftsReceivedCount: giftsReceived.length,
      sharedReportsCount: sharedReports.length,
    },
    newFriends,
    colonies,
    messagedOrCalled,
    purchases,
    giftsReceived,
    sharedReports,
  };
}

export async function generateAndDispatchWeeklyDigest(guardianId: string, io?: any) {
  const profile = await ensureFamilyProfile(guardianId);
  const state = await formatFamilyStateForUser(guardianId);
  const teenSummaries = await Promise.all(
    state.teens.map(async (t: any) => {
      const act = await getFamilyMemberActivity({ callerId: guardianId, targetMemberId: t.targetUserId, days: 7 });
      if (!act.ok) return null;
      return {
        teen: act.member,
        totals: act.totals,
      };
    }),
  );
  const validSummaries = teenSummaries.filter((x): x is NonNullable<typeof x> => Boolean(x));
  const nowIso = new Date().toISOString();

  const dbReady = await ensureFamilyTables();
  if (dbReady) {
    await dbQuery(
      'UPDATE anticeil_family_profiles SET last_digest_sent_at = NOW(), updated_at = NOW() WHERE user_id = $1',
      [guardianId],
    ).catch(() => {});
  }
  const kvProfiles = await kvGet<Record<string, FamilyProfileRecord>>('family_profiles_kv', {});
  if (kvProfiles[guardianId]) {
    kvProfiles[guardianId].lastDigestSentAt = nowIso;
    await kvSet('family_profiles_kv', kvProfiles);
  }

  const guardianInfo = await resolveUserSummaryById(guardianId);
  const subject = `[Anticeil Family Center] Ringkasan Aktivitas Mingguan (${validSummaries.length} Remaja)`;
  const textLines = validSummaries.map(
    (s) =>
      `• ${s.teen.name} (@${s.teen.username}): ${s.totals.newFriendsCount} teman baru, ${s.totals.activeColoniesCount} colony aktif, ${s.totals.messagedOrCalledCount} kontak pesan/panggilan, ${s.totals.voiceVideoMinutes} menit suara/video, Rp ${s.totals.totalSpentIdr.toLocaleString('id-ID')} belanja, ${s.totals.sharedReportsCount} laporan keamanan.`,
  );

  // Optional Resend email dispatch if configured in env
  let emailDispatched = false;
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || 'Family Center <no-reply@anticeil.com>').trim();
  if (profile.familyEmailsEnabled && resendKey && guardianInfo.email) {
    try {
      const htmlBody = `
        <div style="font-family:Inter,sans-serif;background:#0a0b0d;color:#f4f4f5;padding:24px;border-radius:12px;">
          <h2 style="margin:0 0 8px;">Anticeil Family Center — Ringkasan 7 Hari</h2>
          <p style="color:#a1a1aa;font-size:13px;">Halo ${guardianInfo.name}, berikut ringkasan transparan aktivitas akun remaja Anda selama 7 hari terakhir (isi pesan & suara tetap dirahasiakan):</p>
          <ul>${validSummaries
            .map(
              (s) =>
                `<li style="margin:8px 0;"><strong>${s.teen.name}</strong>: ${s.totals.newFriendsCount} teman baru, ${s.totals.activeColoniesCount} colony, ${s.totals.voiceVideoMinutes} menit voice/video, Rp ${s.totals.totalSpentIdr.toLocaleString('id-ID')} belanja</li>`,
            )
            .join('')}</ul>
        </div>
      `;
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [guardianInfo.email],
          subject,
          html: htmlBody,
        }),
      });
      emailDispatched = res.ok;
    } catch {}
  }

  await pushFamilyNotification(io, {
    userId: guardianId,
    actorId: guardianId,
    actorName: 'Anticeil Family Center',
    type: 'family_weekly_digest',
    title: 'Ringkasan Mingguan Family Center Siap',
    summary:
      validSummaries.length > 0
        ? textLines.join(' | ')
        : 'Belum ada remaja terhubung untuk ringkasan minggu ini.',
  });

  return {
    success: true,
    sentAt: nowIso,
    recipientEmail: guardianInfo.email,
    emailDispatched,
    familyEmailsEnabled: profile.familyEmailsEnabled,
    subject,
    summaries: validSummaries,
  };
}

function nowIsoFallback(): string {
  return new Date().toISOString();
}
