import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { isFamilyTablesReady, markFamilyTablesReady } from './family.shared';
import { FamilyProfileRecord } from '../../domain/entities/family.types';
import { generatePairCode } from './family.shared';

export async function ensureFamilyTables(): Promise<boolean> {
  if (isFamilyTablesReady()) return true;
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
    markFamilyTablesReady();
    return true;
  } catch {
    return false;
  }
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
