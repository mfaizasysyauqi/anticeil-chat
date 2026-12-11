import { kvGet } from '../../../../core/infrastructure/db';
import { kvGetFriends, kvIsDmAccepted } from './permissions.friends-kv';
import { PolicyEvalContext } from '../../domain/entities/permissions.types';

export async function evaluateRelationship(
  ctx: PolicyEvalContext,
  userA: string,
  userB: string,
  dmChannelId?: string,
): Promise<{
  isBlocked: boolean;
  areFriends: boolean;
  mutualFriendsCount: number;
  sharedColonyIds: string[];
  hasAcceptedDmConversation: boolean;
}> {
  let idsA = [userA];
  let idsB = [userB];

  if (ctx.ds && ctx.dbReady && ctx.resolveEquivalentUserIds) {
    try {
      idsA = await ctx.resolveEquivalentUserIds(ctx.ds, userA);
      idsB = await ctx.resolveEquivalentUserIds(ctx.ds, userB);
    } catch {}
  }

  let isBlocked = false;
  let areFriends = false;
  let mutualFriendsCount = 0;
  const sharedHubSet = new Set<string>();
  let hasAcceptedDmConversation = false;

  if (ctx.ds && ctx.dbReady) {
    try {
      const blocked = await ctx.ds.query(
        'SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1)) LIMIT 1',
        [idsA, idsB],
      );
      isBlocked = Boolean(blocked && blocked.length > 0);

      const friendRows = await ctx.ds.query(
        `SELECT 1 FROM anticeil_friends
         WHERE (user_id = ANY($1) AND friend_id = ANY($2))
            OR (user_id = ANY($2) AND friend_id = ANY($1))
         LIMIT 1`,
        [idsA, idsB],
      );
      areFriends = Boolean(friendRows && friendRows.length > 0);

      if (!areFriends) {
        const mutualRows = await ctx.ds.query(
          `SELECT COUNT(DISTINCT a.fid)::int AS cnt FROM (
             SELECT CASE WHEN user_id = ANY($1) THEN friend_id ELSE user_id END AS fid
             FROM anticeil_friends WHERE user_id = ANY($1) OR friend_id = ANY($1)
           ) a
           INNER JOIN (
             SELECT CASE WHEN user_id = ANY($2) THEN friend_id ELSE user_id END AS fid
             FROM anticeil_friends WHERE user_id = ANY($2) OR friend_id = ANY($2)
           ) b ON a.fid = b.fid`,
          [idsA, idsB],
        );
        mutualFriendsCount = Number(mutualRows?.[0]?.cnt || 0);
      }

      const sharedHubRows = await ctx.ds.query(
        `SELECT DISTINCT a.hub_id
         FROM anticeil_community_members a
         INNER JOIN anticeil_community_members b ON a.hub_id = b.hub_id
         WHERE a.user_id = ANY($1) AND b.user_id = ANY($2) AND a.hub_id != 'anticeil'`,
        [idsA, idsB],
      );
      for (const r of sharedHubRows || []) {
        if (r.hub_id) sharedHubSet.add(r.hub_id);
      }

      if (dmChannelId) {
        const altUnderscore = dmChannelId.replace(/^dm-/, 'dm_').replace(/-/g, '_');
        const altDash = dmChannelId.replace(/^dm_/, 'dm-').replace(/_/g, '-');
        const candidates = Array.from(new Set([dmChannelId, altUnderscore, altDash]));

        const repliedRows = await ctx.ds.query(
          'SELECT 1 FROM anticeil_community_messages WHERE channel_id = ANY($1) AND sender_id = ANY($2) LIMIT 1',
          [candidates, idsB],
        );
        if (repliedRows && repliedRows.length > 0) {
          hasAcceptedDmConversation = true;
        } else {
          const acceptedChRows = await ctx.ds.query(
            'SELECT 1 FROM anticeil_community_channels WHERE id = ANY($1) AND is_direct_message = TRUE LIMIT 1',
            [candidates],
          );
          if (acceptedChRows && acceptedChRows.length > 0) {
            hasAcceptedDmConversation = true;
          }
        }
      }
    } catch {}
  } else {
    // KV & in-memory fallback parity
    const kvBlockedA = (await kvGet<string[]>(`community_blocked_${userA}`, [])) || [];
    const kvBlockedB = (await kvGet<string[]>(`community_blocked_${userB}`, [])) || [];
    isBlocked = kvBlockedA.includes(userB) || kvBlockedB.includes(userA);

    const friendsA = await kvGetFriends(userA);
    const friendsB = await kvGetFriends(userB);
    areFriends = friendsA.some((f) => idsB.includes(f.id)) || friendsB.some((f) => idsA.includes(f.id));
    if (!areFriends) {
      const setA = new Set(friendsA.map((f) => f.id));
      mutualFriendsCount = friendsB.filter((f) => setA.has(f.id)).length;
    }

    if (dmChannelId) {
      const msgs = ctx.memoryMessages?.[dmChannelId] || [];
      if (msgs.some((m) => m.senderId && idsB.includes(m.senderId)) || (await kvIsDmAccepted(dmChannelId))) {
        hasAcceptedDmConversation = true;
      }
    }
  }

  // Merge in-memory colony memberships (supports both Record<userId, role> map and arrays)
  if (ctx.memoryHubMembers) {
    for (const [hubId, entry] of Object.entries(ctx.memoryHubMembers)) {
      if (!hubId || hubId === 'anticeil' || !entry) continue;
      if (Array.isArray(entry)) {
        const hasA = entry.some((m) => idsA.includes(String(m?.userId || m?.id || '')));
        const hasB = entry.some((m) => idsB.includes(String(m?.userId || m?.id || '')));
        if (hasA && hasB) sharedHubSet.add(hubId);
      } else if (typeof entry === 'object') {
        const hasA = idsA.some((id) => Boolean((entry as Record<string, any>)[id]));
        const hasB = idsB.some((id) => Boolean((entry as Record<string, any>)[id]));
        if (hasA && hasB) sharedHubSet.add(hubId);
      }
    }
  }

  if (dmChannelId && !hasAcceptedDmConversation && (await kvIsDmAccepted(dmChannelId))) {
    hasAcceptedDmConversation = true;
  }

  return {
    isBlocked,
    areFriends,
    mutualFriendsCount,
    sharedColonyIds: Array.from(sharedHubSet),
    hasAcceptedDmConversation,
  };
}
