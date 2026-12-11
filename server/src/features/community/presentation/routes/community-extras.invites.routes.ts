import dns from 'dns/promises';
import type { FastifyInstance } from 'fastify';
import { dbQuery, getDbUserProfile, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';
import { assertColonyModerationPermission, getModerationRuntimeContext } from '../../data/repositories/moderation.service';
import { recordColonyAuditLog } from '../../data/repositories/notifications-audit.service';

export function registerInviteRoutes(app: FastifyInstance) {
  registerDual(app, 'get', '/v1/colony/colonies/:colonyId/pause-invites', async (req) => {
    const { colonyId } = req.params as { colonyId: string };
    const key = `colony_security_pause_${colonyId}`;
    const state = await kvGet<any>(key, {
      isPaused: false,
      pauseDuration: '2 hours',
      pauseDMs: false,
      pausedUntil: null,
    });
    if (state?.isPaused && state?.pausedUntil) {
      const expiresMs = new Date(state.pausedUntil).getTime();
      if (!Number.isNaN(expiresMs) && Date.now() >= expiresMs) {
        const cleared = { ...state, isPaused: false, pausedUntil: null, updatedAt: new Date().toISOString() };
        await kvSet(key, cleared);
        return cleared;
      }
    }
    return state;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:colonyId/pause-invites', async (req, reply) => {
    const { colonyId } = req.params as { colonyId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, colonyId, 'manage_colony', {
      require2faCheck: true,
    });
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const userId = perm.callerId;
    const body = (req.body as any) || {};
    const isPaused = Boolean(body.isPaused);
    const pauseDuration = String(body.pauseDuration || 'indefinite');
    const hourMatch = isPaused ? pauseDuration.match(/^(\d+)\s*hour/i) : null;
    const pausedUntil =
      isPaused && hourMatch
        ? new Date(Date.now() + Number(hourMatch[1]) * 3600_000).toISOString()
        : null;
    const data = {
      isPaused,
      pauseDuration,
      pauseDMs: Boolean(body.pauseDMs),
      pausedUntil,
      updatedBy: userId,
      updatedAt: new Date().toISOString(),
    };
    await kvSet(`colony_security_pause_${colonyId}`, data);

    const actorProfile = await getDbUserProfile(userId).catch(() => null);
    const actorName = actorProfile?.name || (req as any).principal?.name || 'Admin';
    await recordColonyAuditLog({
      ds: modCtx.ds,
      dbReady: modCtx.dbReady,
      app,
      memoryAuditLog: modCtx.memoryAuditLog || {},
      hubId: colonyId,
      action: isPaused ? 'INVITES_PAUSED' : 'INVITES_RESUMED',
      actorId: userId,
      actorName,
      targetName: isPaused ? `Jeda (${pauseDuration})` : 'Undangan Diaktifkan Kembali',
      details: { pauseDuration, pauseDMs: data.pauseDMs, pausedUntil },
    }).catch(() => {});

    if (isPaused && (app as any).io) {
      (app as any).io.emit('COMMUNITY_SAFETY_ALERT', {
        type: 'INVITES_PAUSED',
        hubId: colonyId,
        senderName: actorName,
        matchedKeyword: pauseDuration,
        timestamp: new Date().toISOString(),
      });
    }
    return data;
  });

  registerDual(app, 'post', '/v1/colony/colonies/:id/verify-domain', async (req, reply) => {
    const { id } = req.params as { id: string };
    const modCtx = await getModerationRuntimeContext(app);
    const perm = await assertColonyModerationPermission(req, modCtx, id, 'manage_colony');
    if (!perm.ok) {
      return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const body = ((req as any).body || {}) as { domain?: string };
    const userId = perm.callerId;
    const cleanDomain = String(body.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^(https?:\/\/)?(www\.)?/, '')
      .split('/')[0]
      .replace(/^@/, '');

    if (!cleanDomain || !cleanDomain.includes('.')) {
      return reply.status(400).send({
        success: false,
        domainVerified: false,
        message: 'Format domain tidak valid (contoh: perusahaan.com).',
      });
    }

    let existingToken = '';
    try {
      const rows = await dbQuery<{ domain_verification_token: string }>(
        'SELECT domain_verification_token FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
        [id]
      );
      existingToken = String(rows[0]?.domain_verification_token || '').trim();
    } catch {}
    const token = existingToken || `anticeil-verify=${id.slice(0, 8)}`;

    let dnsMatched = false;
    for (const host of [cleanDomain, `_anticeil.${cleanDomain}`]) {
      try {
        const records = await dns.resolveTxt(host);
        if (records.some((parts) => parts.join('').includes(token))) {
          dnsMatched = true;
          break;
        }
      } catch {}
    }

    let adminEmailDomainMatched = false;
    if (!dnsMatched) {
      const profile = await getDbUserProfile(userId);
      const resolvedEmail = String(
        profile?.email || (userId !== 'default-user' ? (req as any).principal?.email : '') || ''
      );
      const userDomain = resolvedEmail.split('@')[1]?.toLowerCase().trim();
      if (userDomain && userDomain === cleanDomain) {
        adminEmailDomainMatched = true;
      }
    }

    if (!dnsMatched && !adminEmailDomainMatched) {
      return reply.status(400).send({
        success: false,
        domainVerified: false,
        token,
        message: `TXT record "${token}" belum ditemukan pada DNS ${cleanDomain} (dan email akun Anda bukan @${cleanDomain}).`,
      });
    }

    try {
      await dbQuery(
        `UPDATE anticeil_community_hubs
         SET domain_verified = true,
             domain_verification_token = $2,
             updated_at = NOW()
         WHERE id = $1`,
        [id, token]
      );
    } catch {}
    const colonies = await kvGet<any[]>('community_colonies', []);
    if (Array.isArray(colonies) && colonies.length > 0) {
      const updated = colonies.map((c) =>
        c.id === id ? { ...c, domainVerified: true, domainVerificationToken: token } : c
      );
      await kvSet('community_colonies', updated);
    }
    await kvSet(`colony_domain_verified_${id}`, { domainVerified: true, domain: cleanDomain, token });
    return {
      success: true,
      domainVerified: true,
      token,
      verifiedVia: dnsMatched ? 'dns_txt' : 'org_admin_email',
    };
  });

  for (const base of ['/v1/colony/colonies', '/v1/colonies']) {
    registerDual(app, 'get', `${base}/:colonyId/members/me/profile`, async (req, reply) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      return kvGet(`colony_member_profile_${colonyId}_${userId}`, {
        colonyId,
        nickname: '',
        avatarUrl: null,
        bannerUrl: null,
        bannerColor: '#5c4d44',
        bio: '',
      });
    });

    registerDual(app, 'put', `${base}/:colonyId/members/me/profile`, async (req, reply) => {
      const { colonyId } = req.params as { colonyId: string };
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const body = (req.body as any) || {};
      const key = `colony_member_profile_${colonyId}_${userId}`;
      const existing = await kvGet<any>(key, { colonyId });
      const updated = { ...existing, ...body, colonyId };
      await kvSet(key, updated);
      return updated;
    });
  }
}
