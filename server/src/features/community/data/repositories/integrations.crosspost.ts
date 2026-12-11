import crypto from 'crypto';
import { dbQuery, kvGet, kvSet, sharedMemoryKv } from '../../../../core/infrastructure/db';
import { isPublicFollowableSourceChannel } from './integrations.follows';
import {
  dbOnline,
  emitSocket,
  getChannelNameSync,
  getCommunityRuntimeContext,
  getReadyDb,
  parseJsonSafe,
} from './integrations.runtime';

async function getAllFollowCollections(): Promise<Array<{ key: string; list: any[] }>> {
  const byKey = new Map<string, any[]>();
  for (const [k, v] of sharedMemoryKv.entries()) {
    if (k.startsWith('colony_followed_channels_') && Array.isArray(v)) {
      byKey.set(k, v);
    }
  }
  if (dbOnline()) {
    try {
      const rows = await dbQuery<{ key: string; value: any }>(
        "SELECT key, value FROM anticeil_key_value WHERE key LIKE 'colony_followed_channels_%'"
      );
      for (const r of rows || []) {
        const parsed = parseJsonSafe<any[]>(r.value, []);
        if (Array.isArray(parsed) && !byKey.has(r.key)) {
          byKey.set(r.key, parsed);
        }
      }
    } catch {}
  }
  return Array.from(byKey.entries()).map(([key, list]) => ({ key, list }));
}

async function persistCrosspostMessage(params: {
  follow: any;
  sourceChannelId: string;
  sourceMessage: {
    id: string;
    senderId?: string;
    senderName?: string;
    senderEmail?: string;
    senderAvatar?: string | null;
    content?: string;
    attachments?: any[];
  };
}) {
  const runtimeCtx = getCommunityRuntimeContext();
  const { follow, sourceChannelId, sourceMessage } = params;
  const ds = await getReadyDb();
  const nowIso = new Date().toISOString();
  const crosspostSource = {
    sourceChannelId,
    sourceChannelName: follow.sourceChannelName || getChannelNameSync(sourceChannelId, 'pengumuman'),
    sourceColonyId: follow.sourceColonyId || '',
    sourceColonyName: follow.sourceColonyName || 'Colony',
    originalMessageId: sourceMessage.id,
    originalSenderName: sourceMessage.senderName || 'Pengguna Anticeil',
  };

  const crossMsg = {
    id: `msg-xpost-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    channelId: follow.targetChannelId,
    senderId: sourceMessage.senderId || 'bot-crosspost',
    senderName:
      sourceMessage.senderName ||
      `${crosspostSource.sourceColonyName} #${crosspostSource.sourceChannelName}`,
    senderEmail: sourceMessage.senderEmail || 'crosspost@anticeil.internal',
    senderAvatar: sourceMessage.senderAvatar || null,
    senderRole: 'bot',
    content: sourceMessage.content || '',
    createdAt: nowIso,
    attachments: Array.isArray(sourceMessage.attachments) ? sourceMessage.attachments : [],
    reactions: {},
    replyTo: null,
    crosspostSource,
  };

  if (ds) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_messages
         (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to, crosspost_source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          crossMsg.id,
          crossMsg.channelId,
          crossMsg.senderId,
          crossMsg.senderName,
          crossMsg.senderEmail,
          crossMsg.senderAvatar,
          crossMsg.senderRole,
          crossMsg.content,
          JSON.stringify(crossMsg.attachments),
          JSON.stringify(crossMsg.reactions),
          crossMsg.createdAt,
          null,
          JSON.stringify(crosspostSource),
        ]
      );
    } catch {}
  }

  if (!runtimeCtx.memoryMessages[follow.targetChannelId]) {
    runtimeCtx.memoryMessages[follow.targetChannelId] = [];
  }
  runtimeCtx.memoryMessages[follow.targetChannelId].push(crossMsg);
  emitSocket('COMMUNITY_CHAT_MESSAGE', crossMsg);
  return crossMsg;
}

export async function deliverFollowedChannelCrossposts(params: {
  sourceChannelId: string;
  sourceMessage: any;
}): Promise<number> {
  if (!params.sourceChannelId || !params.sourceMessage) return 0;
  // Never re-crosspost an already cross-posted message (loop prevention)
  if (params.sourceMessage.crosspostSource) return 0;
  if (!(await isPublicFollowableSourceChannel(params.sourceChannelId))) return 0;

  const collections = await getAllFollowCollections();
  let deliveredCount = 0;

  for (const { key, list } of collections) {
    let changed = false;
    const nextList: any[] = [];

    for (const follow of list) {
      if (
        follow &&
        follow.sourceChannelId === params.sourceChannelId &&
        follow.targetChannelId &&
        follow.targetChannelId !== params.sourceChannelId &&
        follow.enabled !== false
      ) {
        const sent = await persistCrosspostMessage({
          follow,
          sourceChannelId: params.sourceChannelId,
          sourceMessage: params.sourceMessage,
        });
        changed = true;
        deliveredCount += 1;
        nextList.push({
          ...follow,
          deliveryCount: Number(follow.deliveryCount || 0) + 1,
          lastDeliveredAt: sent.createdAt,
        });
      } else {
        nextList.push(follow);
      }
    }

    if (changed) {
      await kvSet(key, nextList);
      const targetColonyId = key.replace('colony_followed_channels_', '');
      emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', { colonyId: targetColonyId });
    }
  }

  return deliveredCount;
}

export async function testFollowedChannel(params: {
  colonyId: string;
  followId: string;
  actorName?: string;
}) {
  const key = `colony_followed_channels_${params.colonyId}`;
  const list = await kvGet<any[]>(key, []);
  const safe = Array.isArray(list) ? list : [];
  const follow = safe.find((f) => f.id === params.followId);
  if (!follow) return null;

  if (follow.enabled === false) {
    return {
      ok: false as const,
      status: 400,
      error: 'FOLLOW_PAUSED',
      message: 'Langganan saluran sedang dijeda. Aktifkan terlebih dahulu untuk menguji pengiriman.',
    };
  }

  const sent = await persistCrosspostMessage({
    follow,
    sourceChannelId: follow.sourceChannelId,
    sourceMessage: {
      id: `test_${Date.now()}`,
      senderId: 'bot-crosspost-test',
      senderName: `${follow.sourceColonyName || 'Colony'} #${follow.sourceChannelName || 'pengumuman'}`,
      content: `Pengujian cross-post otomatis dari **${follow.sourceColonyName || 'Colony'} #${follow.sourceChannelName || 'pengumuman'}** ke **#${follow.targetChannelName || follow.targetChannelId}** berhasil tersambung.`,
    },
  });

  const next = safe.map((f) =>
    f.id === follow.id
      ? {
          ...f,
          deliveryCount: Number(f.deliveryCount || 0) + 1,
          lastDeliveredAt: sent.createdAt,
        }
      : f
  );
  await kvSet(key, next);
  emitSocket('COLONY_FOLLOWED_CHANNEL_UPDATED', {
    colonyId: params.colonyId,
    follow: next.find((f) => f.id === follow.id),
  });

  return {
    ok: true as const,
    message: sent,
    follow: next.find((f) => f.id === follow.id),
  };
}
