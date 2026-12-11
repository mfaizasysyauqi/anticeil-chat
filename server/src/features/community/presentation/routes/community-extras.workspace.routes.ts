import type { FastifyInstance } from 'fastify';
import {
  dbQuery,
  getDbUserProfile,
  getReqUserId,
  kvGet,
  kvSet,
  requireAuthUserId,
} from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';
import {
  assertColonyModerationPermission,
  getModerationRuntimeContext,
  verifyChannelAccess,
} from '../../data/repositories/moderation.service';
import { recordColonyAuditLog } from '../../data/repositories/notifications-audit.service';

export function registerWorkspaceRoutes(app: FastifyInstance) {
  for (const chPath of ['/v1/channels/:channelId/kanban', '/v1/colony/channels/:channelId/kanban']) {
    registerDual(app, 'get', chPath, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = req.params as { channelId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, channelId);
      if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      const cards = await kvGet<any[]>(`channel_kanban_${channelId}`, []);
      return { channelId, cards: Array.isArray(cards) ? cards : [] };
    });

    registerDual(app, 'put', chPath, async (req, reply) => {
      const userId = requireAuthUserId(req, reply);
      if (!userId) return;
      const { channelId } = req.params as { channelId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, channelId);
      if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      const body = (req.body as any) || {};
      const cards = Array.isArray(body.cards) ? body.cards : Array.isArray(body) ? body : [];
      await kvSet(`channel_kanban_${channelId}`, cards);
      try {
        (app as any).io?.emit('COMMUNITY_KANBAN_UPDATED', { channelId, cards });
      } catch {}
      return { success: true, channelId, cards };
    });
  }

  for (const notePath of ['/v1/users/:targetUserId/note', '/v1/colony/users/:targetUserId/note']) {
    registerDual(app, 'get', notePath, async (req, reply) => {
      const me = requireAuthUserId(req, reply);
      if (!me) return;
      const { targetUserId } = req.params as { targetUserId: string };
      const saved = await kvGet<{ note?: string; updatedAt?: string }>(`user_note_${me}_${targetUserId}`, { note: '' });
      return { targetUserId, note: saved?.note || '', updatedAt: saved?.updatedAt || null };
    });

    registerDual(app, 'put', notePath, async (req, reply) => {
      const { targetUserId } = req.params as { targetUserId: string };
      const me = getReqUserId(req);
      if (!me || me === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
      const note = String((req.body as any)?.note || '').slice(0, 500);
      const payload = { targetUserId, note, updatedAt: new Date().toISOString() };
      await kvSet(`user_note_${me}_${targetUserId}`, payload);
      return { success: true, ...payload };
    });
  }

  for (const nickPath of ['/v1/colonies/:hubId/members/:userId/nickname', '/v1/colony/colonies/:hubId/members/:userId/nickname']) {
    registerDual(app, 'put', nickPath, async (req, reply) => {
      const { hubId, userId } = req.params as { hubId: string; userId: string };
      const callerId = getReqUserId(req);
      if (!callerId || callerId === 'default-user') return reply.status(401).send({ error: 'Unauthorized' });
      const modCtx = await getModerationRuntimeContext(app);
      if (userId !== callerId) {
        const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members');
        if (!perm.ok) {
          return reply.status(perm.status).send({ error: perm.error, message: perm.message });
        }
      }
      const nickname = String((req.body as any)?.nickname || '').trim().slice(0, 64);

      try {
        await dbQuery(
          'UPDATE anticeil_community_members SET nickname = $1 WHERE hub_id = $2 AND user_id = $3',
          [nickname || null, hubId, userId]
        );
      } catch {}

      const profKey = `colony_member_profile_${hubId}_${userId}`;
      const existing = await kvGet<any>(profKey, {});
      await kvSet(profKey, { ...existing, nickname: nickname || null, updatedAt: new Date().toISOString() });
      const actorProf = await getDbUserProfile(callerId).catch(() => null);
      await recordColonyAuditLog({
        ds: modCtx.ds,
        dbReady: modCtx.dbReady,
        app,
        memoryAuditLog: modCtx.memoryAuditLog || {},
        hubId,
        action: 'MEMBER_NICKNAME_UPDATE',
        actorId: callerId,
        actorName: actorProf?.name || (req as any).principal?.name || callerId,
        targetId: userId,
        targetName: nickname || userId,
        details: { nickname: nickname || '(dihapus)' },
      }).catch(() => {});

      try {
        (app as any).io?.emit('COMMUNITY_MEMBER_NICKNAME_UPDATED', { hubId, userId, nickname });
      } catch {}
      return { success: true, hubId, userId, nickname };
    });
  }

  for (const prunePath of ['/v1/colonies/:hubId/members/prune', '/v1/colony/colonies/:hubId/members/prune']) {
    registerDual(app, 'post', prunePath, async (req, reply) => {
      const { hubId } = req.params as { hubId: string };
      const modCtx = await getModerationRuntimeContext(app);
      const perm = await assertColonyModerationPermission(req, modCtx, hubId, 'kick_members', {
        require2faCheck: true,
      });
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
      const callerId = perm.callerId;
      const body = (req.body as any) || {};
      const days = Math.max(1, Math.min(90, Number(body.days || 7)));
      const dryRun = Boolean(body.dryRun);
      const roleFilter = Array.isArray(body.roleIds) ? body.roleIds : [];

      const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
      let candidateIds: string[] = [];

      try {
        const rows = await dbQuery<any>(
          `SELECT user_id, role, joined_at FROM anticeil_community_members
           WHERE hub_id = $1 AND role != 'owner' AND joined_at < $2`,
          [hubId, cutoff]
        );
        candidateIds = (rows || [])
          .filter((r: any) => roleFilter.length === 0 || roleFilter.includes(r.role))
          .map((r: any) => String(r.user_id));
      } catch {}

      const kvMem = await kvGet<Record<string, Record<string, string>>>('colony_members_kv', {});
      const memEntries = kvMem?.[hubId] || modCtx.memoryHubMembers?.[hubId] || {};
      if (candidateIds.length === 0) {
        candidateIds = Object.entries(memEntries)
          .filter(([uid, role]) => {
            if (role === 'owner' || uid === callerId) return false;
            return roleFilter.length === 0 || roleFilter.includes(role);
          })
          .map(([uid]) => uid);
      }

      if (!dryRun && candidateIds.length > 0) {
        try {
          await dbQuery(
            'DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = ANY($2::varchar[]) AND role != $3',
            [hubId, candidateIds, 'owner']
          );
        } catch {}
        if (modCtx.memoryHubMembers?.[hubId]) {
          for (const uid of candidateIds) delete modCtx.memoryHubMembers[hubId][uid];
        }
        if (kvMem[hubId]) {
          for (const uid of candidateIds) delete kvMem[hubId][uid];
          await kvSet('colony_members_kv', kvMem);
        }
        const actorProf = await getDbUserProfile(callerId).catch(() => null);
        await recordColonyAuditLog({
          ds: modCtx.ds,
          dbReady: modCtx.dbReady,
          app,
          memoryAuditLog: modCtx.memoryAuditLog || {},
          hubId,
          action: 'MEMBER_PRUNE',
          actorId: callerId,
          actorName: actorProf?.name || (req as any).principal?.name || callerId,
          targetName: `${candidateIds.length} anggota`,
          details: { days, prunedCount: candidateIds.length, prunedUserIds: candidateIds },
        }).catch(() => {});
        for (const uid of candidateIds) {
          try {
            (app as any).io?.emit('COMMUNITY_MEMBER_KICKED', { hubId, userId: uid });
          } catch {}
        }
      }

      return { success: true, dryRun, days, prunedCount: candidateIds.length, prunedUserIds: candidateIds };
    });
  }
}
