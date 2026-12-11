import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from '../../data/repositories/community-extras.shared';
import { assertColonyModerationPermission, getModerationRuntimeContext, verifyChannelAccess } from '../../data/repositories/moderation.service';

export function registerThreadsStageRoutes(app: FastifyInstance) {
  registerDual(app, 'put', '/v1/colony/channels/:channelId/threads/:threadId', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    const targetThread = (Array.isArray(list) ? list : []).find((t) => t.id === threadId);
    const isAuthor = targetThread?.authorId && String(targetThread.authorId) === userId;
    if (!isAuthor && chAccess.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, chAccess.hubId, 'manage_messages');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
    }
    const body = (req.body as any) || {};
    const nextTitle = body.title ?? body.name ?? null;
    const nextContent = body.content ?? body.description ?? null;
    try {
      await dbQuery(
        'UPDATE anticeil_community_threads SET title = COALESCE($1, title), content = COALESCE($2, content), is_locked = COALESCE($3, is_locked), updated_at = NOW() WHERE id = $4',
        [nextTitle, nextContent, typeof body.isLocked === 'boolean' ? body.isLocked : null, threadId]
      );
    } catch {}
    const updated = (Array.isArray(list) ? list : []).map((t) =>
      t.id === threadId
        ? {
            ...t,
            ...body,
            ...(nextTitle !== null ? { title: nextTitle, name: nextTitle } : {}),
            ...(nextContent !== null ? { content: nextContent, description: nextContent } : {}),
          }
        : t
    );
    await kvSet(key, updated);
    return updated.find((t) => t.id === threadId) || { success: true, id: threadId, ...body };
  });

  registerDual(app, 'delete', '/v1/colony/channels/:channelId/threads/:threadId', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId, threadId } = req.params as { channelId: string; threadId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const chAccess = await verifyChannelAccess(modCtx, userId, channelId);
    if (!chAccess.ok) {
      return reply.status(chAccess.status || 403).send({ error: chAccess.error, message: chAccess.message });
    }
    const key = `colony_threads_${channelId}`;
    const list = await kvGet<any[]>(key, []);
    const targetThread = (Array.isArray(list) ? list : []).find((t) => t.id === threadId);
    const isAuthor = targetThread?.authorId && String(targetThread.authorId) === userId;
    if (!isAuthor && chAccess.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, chAccess.hubId, 'manage_messages');
      if (!perm.ok) {
        return reply.status(perm.status).send({ error: perm.error, message: perm.message });
      }
    }
    try {
      await dbQuery('DELETE FROM anticeil_community_messages WHERE channel_id = $1', [threadId]);
      await dbQuery('DELETE FROM anticeil_community_threads WHERE id = $1', [threadId]);
    } catch {}
    await kvSet(
      key,
      (Array.isArray(list) ? list : []).filter((t) => t.id !== threadId)
    );
    return { success: true, id: threadId };
  });

  const defaultStage = (channelId: string) => ({
    channelId,
    status: 'waiting',
    topic: '',
    speakers: [],
    audience: [],
  });

  registerDual(app, 'get', '/v1/colony/channels/:channelId/stage', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    return kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/start', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = {
      ...current,
      status: 'live',
      topic: body.topic || current.topic || 'Stage Discussion',
      speakers: body.speakers || current.speakers || [],
      audience: body.audience || current.audience || [],
      startedAt: new Date().toISOString(),
    };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/end', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, status: 'waiting', endedAt: new Date().toISOString() };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'put', '/v1/colony/channels/:channelId/stage/topic', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    if (access.hubId) {
      const perm = await assertColonyModerationPermission(req, modCtx, access.hubId, 'manage_messages');
      if (!perm.ok) return reply.status(perm.status).send({ error: perm.error, message: perm.message });
    }
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const updated = { ...current, topic: body.topic || '' };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });

  registerDual(app, 'post', '/v1/colony/channels/:channelId/stage/hand-raise', async (req, reply) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { channelId } = req.params as { channelId: string };
    const modCtx = await getModerationRuntimeContext(app);
    const access = await verifyChannelAccess(modCtx, userId, channelId);
    if (!access.ok) return reply.status(access.status || 403).send({ error: access.error, message: access.message });
    const body = (req.body as any) || {};
    const current = await kvGet<any>(`colony_stage_${channelId}`, defaultStage(channelId));
    const isRaised = Boolean(body.isHandRaised);
    const updatedAudience = (current.audience || []).map((a: any) =>
      a.id === userId ? { ...a, isHandRaised: isRaised } : a
    );
    const updated = { ...current, audience: updatedAudience };
    await kvSet(`colony_stage_${channelId}`, updated);
    return updated;
  });
}
