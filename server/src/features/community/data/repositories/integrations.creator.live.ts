import crypto from 'crypto';
import { deliverFollowedChannelCrossposts } from './integrations.crosspost';
import { audit, emitSocket, getCommunityRuntimeContext, getReadyDb } from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';
import { getHubIntegrationsRecord, persistHubIntegrationsRecord } from './integrations.creator.store';

export async function announceCreatorLiveTest(params: {
  hubId: string;
  provider: CreatorProvider;
  body?: any;
  actorName?: string;
}) {
  const runtimeCtx = getCommunityRuntimeContext();
  const b = params.body || {};
  const ds = await getReadyDb();
  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const config = allIntegrations[params.provider];
  if (!config || !config.connected) {
    return {
      ok: false as const,
      status: 400,
      error: `Integrasi ${params.provider === 'twitch' ? 'Twitch' : 'YouTube'} belum terhubung.`,
    };
  }

  const targetChannelId = b.channelId || config.notificationChannelId;
  if (!targetChannelId) {
    return {
      ok: false as const,
      status: 400,
      error: 'Pilih saluran notifikasi terlebih dahulu sebelum mengirim uji pengumuman live.',
    };
  }

  const creatorLabel =
    config.displayTitle || config.accountName || config.channelName || params.provider;
  const streamUrl =
    b.streamUrl ||
    config.channelUrl ||
    (params.provider === 'twitch' ? `https://twitch.tv/${config.accountName}` : 'https://youtube.com');
  const title =
    String(b.title || '').trim() ||
    (params.provider === 'twitch'
      ? `${creatorLabel} sedang LIVE di Twitch!`
      : `${creatorLabel} merilis siaran / video baru di YouTube!`);

  const msgId = `msg-live-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const nowIso = new Date().toISOString();
  const attachments = [
    {
      type: 'embed',
      title,
      url: streamUrl,
      description: `Notifikasi otomatis dari integrasi ${params.provider === 'twitch' ? 'Twitch Creator' : 'YouTube Creator'} • ${streamUrl}`,
      color: params.provider === 'twitch' ? '#9146ff' : '#ef4444',
    },
  ];
  const liveMessage = {
    id: msgId,
    channelId: targetChannelId,
    senderId: `bot-${params.provider}`,
    senderName: params.provider === 'twitch' ? 'Twitch Live' : 'YouTube Creator',
    senderEmail: `${params.provider}@anticeil.internal`,
    senderAvatar: config.avatarUrl || null,
    senderRole: 'bot',
    content: `**${title}**\nTonton sekarang: ${streamUrl}`,
    createdAt: nowIso,
    attachments,
    reactions: {},
    replyTo: null,
  };

  if (ds) {
    try {
      await ds.query(
        `INSERT INTO anticeil_community_messages
         (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          liveMessage.id,
          liveMessage.channelId,
          liveMessage.senderId,
          liveMessage.senderName,
          liveMessage.senderEmail,
          liveMessage.senderAvatar,
          liveMessage.senderRole,
          liveMessage.content,
          JSON.stringify(liveMessage.attachments),
          JSON.stringify(liveMessage.reactions),
          liveMessage.createdAt,
          null,
        ]
      );
    } catch {}
  }

  if (!runtimeCtx.memoryMessages[targetChannelId]) {
    runtimeCtx.memoryMessages[targetChannelId] = [];
  }
  runtimeCtx.memoryMessages[targetChannelId].push(liveMessage);
  emitSocket('COMMUNITY_CHAT_MESSAGE', liveMessage);

  // If the live notification channel is followed elsewhere, cross-post cleanly
  await deliverFollowedChannelCrossposts({
    sourceChannelId: targetChannelId,
    sourceMessage: liveMessage,
  });

  await audit(
    ds,
    params.hubId,
    'CREATOR_LIVE_TEST_SENT',
    params.actorName || 'Admin',
    creatorLabel,
    { provider: params.provider, channelId: targetChannelId }
  );

  return { ok: true as const, message: liveMessage };
}

export async function disconnectCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const nextAll = { ...allIntegrations };
  delete nextAll[params.provider];
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_DISCONNECTED',
    params.actorName || 'Admin',
    params.provider,
    { provider: params.provider }
  );
  return { ok: true as const, provider: params.provider, integrations: nextAll };
}
