import type { FastifyInstance } from 'fastify';
import { dbQuery, kvGet, kvSet, requireAuthUserId } from '../../../../core/infrastructure/db';
import { registerDual } from './community-extras.shared';
import { getModerationRuntimeContext, verifyChannelAccess } from './moderation.service';

export function registerMessagePollRoutes(app: FastifyInstance): void {
  const pollVoteHandler = async (req: any, reply: any) => {
    const userId = requireAuthUserId(req, reply);
    if (!userId) return;
    const { messageId } = req.params as { messageId: string };
    const { answerIds = [], channelId } = (req.body as any) || {};
    let resolvedChannelId = channelId ? String(channelId) : '';
    if (!resolvedChannelId) {
      try {
        const msgRow = await dbQuery<{ channel_id: string }>(
          'SELECT channel_id FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
          [messageId]
        );
        resolvedChannelId = String(msgRow?.[0]?.channel_id || '');
      } catch {}
    }
    if (resolvedChannelId) {
      const modCtx = await getModerationRuntimeContext(app);
      const access = await verifyChannelAccess(modCtx, userId, resolvedChannelId);
      if (!access.ok) {
        return reply.status(access.status || 403).send({ error: access.error, message: access.message });
      }
    }
    const strAnswerIds = (Array.isArray(answerIds) ? answerIds : []).map(String);

    const updatePoll = (poll: any) => {
      if (!poll) return poll;
      const answers = (poll.answers || []).map((ans: any) => {
        const selected = strAnswerIds.includes(String(ans.id));
        const existingVotes = (Array.isArray(ans.votes) ? ans.votes : []).filter((u: string) => u !== userId);
        return { ...ans, votes: selected ? [...existingVotes, userId] : existingVotes };
      });
      return { ...poll, answers };
    };

    try {
      const rows = await dbQuery<{ attachments: any }>(
        'SELECT attachments FROM anticeil_community_messages WHERE id = $1 LIMIT 1',
        [messageId]
      );
      if (rows[0]?.attachments) {
        const atts = typeof rows[0].attachments === 'string' ? JSON.parse(rows[0].attachments) : rows[0].attachments;
        if (Array.isArray(atts)) {
          const updatedAtts = atts.map((a: any) =>
            a?.type === 'poll' ? { ...a, pollData: updatePoll(a.pollData) } : a
          );
          await dbQuery('UPDATE anticeil_community_messages SET attachments = $1 WHERE id = $2', [
            JSON.stringify(updatedAtts),
            messageId,
          ]);
        }
      }
    } catch {}

    if (channelId) {
      const key = `colony_messages_${channelId}`;
      const msgs = await kvGet<any[]>(key, []);
      if (Array.isArray(msgs) && msgs.length > 0) {
        await kvSet(
          key,
          msgs.map((m) =>
            m.id === messageId
              ? {
                  ...m,
                  poll: updatePoll(m.poll),
                  attachments: m.attachments?.map((a: any) =>
                    a?.type === 'poll' ? { ...a, pollData: updatePoll(a.pollData) } : a
                  ),
                }
              : m
          )
        );
      }
    }
    return { success: true, messageId, answerIds };
  };

  registerDual(app, 'post', '/v1/colony/messages/:messageId/poll-vote', pollVoteHandler);
  registerDual(app, 'post', '/v1/community/messages/:messageId/poll-vote', pollVoteHandler);
}
