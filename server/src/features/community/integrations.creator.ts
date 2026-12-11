import crypto from 'crypto';
import { assertSafeExternalHttpUrl, kvGet, kvSet } from '../../infrastructure/db';
import { deliverFollowedChannelCrossposts } from './integrations.crosspost';
import {
  audit,
  emitSocket,
  getCommunityRuntimeContext,
  getReadyDb,
  parseJsonSafe,
} from './integrations.runtime';
import type { CreatorProvider } from './integrations.runtime';

// ── TWITCH & YOUTUBE CREATOR INTEGRATIONS (Validation, Sync Roles, Emotes, Live Test) ──

export function normalizeCreatorChannel(
  provider: CreatorProvider,
  rawInput: string
): { ok: true; accountName: string; channelUrl: string } | { ok: false; error: string } {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Nama channel atau tautan wajib diisi.' };
  }

  if (provider === 'twitch') {
    let slug = trimmed;
    const twitchUrlMatch = trimmed.match(/twitch\.tv\/([a-zA-Z0-9_]{2,32})/i);
    if (twitchUrlMatch) slug = twitchUrlMatch[1];
    slug = slug.replace(/^@/, '').trim().toLowerCase();
    if (!/^[a-z0-9_]{2,32}$/.test(slug)) {
      return {
        ok: false,
        error: 'Username Twitch harus 2-32 karakter huruf, angka, atau garis bawah (_).',
      };
    }
    return {
      ok: true,
      accountName: slug,
      channelUrl: `https://www.twitch.tv/${slug}`,
    };
  }

  let ytChannelId = '';
  let ytHandle = trimmed;
  const channelIdMatch = trimmed.match(/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{8,})/i);
  const handleUrlMatch = trimmed.match(/youtube\.com\/(?:@|c\/|user\/)([a-zA-Z0-9._-]{2,50})/i);

  if (channelIdMatch) {
    ytChannelId = channelIdMatch[1];
  } else if (handleUrlMatch) {
    ytHandle = handleUrlMatch[1];
  } else if (/^UC[a-zA-Z0-9_-]{8,}$/.test(trimmed)) {
    ytChannelId = trimmed;
  }

  if (ytChannelId) {
    return {
      ok: true,
      accountName: ytChannelId,
      channelUrl: `https://www.youtube.com/channel/${ytChannelId}`,
    };
  }

  const cleanHandle = ytHandle.replace(/^@/, '').trim();
  if (!/^[a-zA-Z0-9._-]{2,50}$/.test(cleanHandle)) {
    return {
      ok: false,
      error: 'Handle YouTube (@nama) atau URL channel tidak valid.',
    };
  }

  return {
    ok: true,
    accountName: `@${cleanHandle}`,
    channelUrl: `https://www.youtube.com/@${cleanHandle}`,
  };
}

export async function verifyCreatorChannelPublic(
  provider: CreatorProvider,
  normalized: { accountName: string; channelUrl: string },
  options: { fetchEmotes?: boolean; skipLookup?: boolean } = {}
): Promise<{
  verifiedOnline: boolean;
  displayTitle?: string;
  avatarUrl?: string | null;
  emotes: Array<{ name: string; url: string }>;
}> {
  if (options.skipLookup) {
    return { verifiedOnline: false, emotes: [] };
  }

  const emotes: Array<{ name: string; url: string }> = [];
  if (provider === 'twitch') {
    const slug = normalized.accountName.toLowerCase();
    let displayTitle: string | undefined;
    let avatarUrl: string | null = null;
    let verifiedOnline = false;

    try {
      const res = await fetch(`https://api.ivr.fi/v2/twitch/user?login=${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (res.ok) {
        const data: any = await res.json();
        const userObj = Array.isArray(data) ? data[0] : data;
        if (userObj && (userObj.displayName || userObj.login)) {
          verifiedOnline = true;
          displayTitle = userObj.displayName || userObj.login;
          avatarUrl = userObj.logo || null;
        }
      }
    } catch {}

    if (options.fetchEmotes) {
      try {
        const emoteRes = await fetch(
          `https://api.ivr.fi/v2/twitch/emotes/${encodeURIComponent(slug)}`,
          { signal: AbortSignal.timeout(2500) }
        );
        if (emoteRes.ok) {
          const eData: any = await emoteRes.json();
          const pools = [
            ...(Array.isArray(eData?.subscriberEmotes) ? eData.subscriberEmotes : []),
            ...(Array.isArray(eData?.followerEmotes) ? eData.followerEmotes : []),
            ...(Array.isArray(eData?.bitEmotes) ? eData.bitEmotes : []),
          ];
          for (const item of pools) {
            const code = String(item?.code || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
            const url = item?.id ? `https://static-cdn.jtvnw.net/emoticons/v2/${item.id}/default/dark/2.0` : '';
            if (code && url && !emotes.some((e) => e.name.toLowerCase() === code.toLowerCase())) {
              emotes.push({ name: code, url });
            }
            if (emotes.length >= 25) break;
          }
        }
      } catch {}
    }

    return { verifiedOnline, displayTitle, avatarUrl, emotes };
  }

  // YouTube best-effort verification
  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(normalized.channelUrl)}&format=json`;
    const res = await fetch(oembedUrl, { signal: AbortSignal.timeout(2500) });
    if (res.ok) {
      const data: any = await res.json();
      return {
        verifiedOnline: true,
        displayTitle: data?.author_name || data?.title || normalized.accountName,
        avatarUrl: data?.thumbnail_url || null,
        emotes: [],
      };
    }
  } catch {}

  try {
    const safeChannelUrl = await assertSafeExternalHttpUrl(normalized.channelUrl).catch(() => null);
    if (!safeChannelUrl) return { verifiedOnline: false, emotes: [] };
    const htmlRes = await fetch(safeChannelUrl, {
      headers: { 'User-Agent': 'Anticeil-Colony/1.0' },
      signal: AbortSignal.timeout(2500),
    });
    if (htmlRes.ok) {
      const html = (await htmlRes.text()).slice(0, 120000);
      const titleMatch = html.match(/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i);
      const imageMatch = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
      if (titleMatch?.[1]) {
        return {
          verifiedOnline: true,
          displayTitle: titleMatch[1],
          avatarUrl: imageMatch?.[1] || null,
          emotes: [],
        };
      }
    }
  } catch {}

  return { verifiedOnline: false, emotes: [] };
}

export async function getHubIntegrationsRecord(hubId: string): Promise<Record<string, any>> {
  const runtimeCtx = getCommunityRuntimeContext();
  const ds = await getReadyDb();
  if (ds) {
    try {
      const rows = await ds.query('SELECT integrations FROM anticeil_community_hubs WHERE id = $1 LIMIT 1', [
        hubId,
      ]);
      if (rows?.[0]?.integrations) {
        const parsed = parseJsonSafe<Record<string, any>>(rows[0].integrations, {});
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {}
  }

  const memHub = runtimeCtx.memoryHubs.find((h) => h.id === hubId);
  if (memHub?.integrations && typeof memHub.integrations === 'object') {
    return memHub.integrations;
  }

  const kvInt = await kvGet<Record<string, any> | null>(`colony_integrations_${hubId}`, null);
  return kvInt && typeof kvInt === 'object' ? kvInt : {};
}

export async function persistHubIntegrationsRecord(hubId: string, integrations: Record<string, any>) {
  const runtimeCtx = getCommunityRuntimeContext();
  const ds = await getReadyDb();
  if (ds) {
    try {
      await ds.query(
        'UPDATE anticeil_community_hubs SET integrations = $1, updated_at = NOW() WHERE id = $2',
        [JSON.stringify(integrations), hubId]
      );
    } catch {}
  }
  const idx = runtimeCtx.memoryHubs.findIndex((h) => h.id === hubId);
  if (idx >= 0) {
    runtimeCtx.memoryHubs[idx].integrations = integrations;
  }
  await kvSet(`colony_integrations_${hubId}`, integrations);
  emitSocket('COMMUNITY_HUB_UPDATED', { id: hubId, integrations });
  return integrations;
}

export async function saveCreatorIntegration(params: {
  hubId: string;
  provider: CreatorProvider;
  body: any;
  actorName?: string;
}) {
  const ds = await getReadyDb();
  const b = params.body || {};
  const rawInput = b.channelUrl || b.accountName || b.channelName || b.input || '';
  const norm = normalizeCreatorChannel(params.provider, rawInput);
  if (!norm.ok) {
    return { ok: false as const, status: 400, error: norm.error };
  }

  const allIntegrations = await getHubIntegrationsRecord(params.hubId);
  const prev = allIntegrations[params.provider] || {};

  const publicMeta = await verifyCreatorChannelPublic(params.provider, norm, {
    skipLookup: Boolean(b.skipPublicLookup),
  });

  const nowIso = new Date().toISOString();
  const gracePeriodDays = [1, 3, 7, 14, 30].includes(Number(b.gracePeriodDays))
    ? Number(b.gracePeriodDays)
    : Number(prev.gracePeriodDays || 7);

  const entry: Record<string, any> = {
    ...prev,
    connected: true,
    channelUrl: norm.channelUrl,
    displayTitle: publicMeta.displayTitle || b.displayTitle || prev.displayTitle || norm.accountName,
    avatarUrl: publicMeta.avatarUrl || b.avatarUrl || prev.avatarUrl || null,
    verifiedOnline: publicMeta.verifiedOnline,
    roleId: b.roleId !== undefined ? b.roleId || undefined : prev.roleId,
    roleName: b.roleName !== undefined ? b.roleName || undefined : prev.roleName,
    gracePeriodDays,
    autoAssignRole: b.autoAssignRole !== undefined ? Boolean(b.autoAssignRole) : prev.autoAssignRole !== false,
    syncEmotes:
      params.provider === 'twitch'
        ? b.syncEmotes !== undefined
          ? Boolean(b.syncEmotes)
          : Boolean(prev.syncEmotes)
        : undefined,
    notificationChannelId:
      b.notificationChannelId !== undefined ? b.notificationChannelId || undefined : prev.notificationChannelId,
    liveAnnouncementsEnabled:
      b.liveAnnouncementsEnabled !== undefined
        ? Boolean(b.liveAnnouncementsEnabled)
        : prev.liveAnnouncementsEnabled !== false,
    connectedAt: prev.connectedAt || nowIso,
    updatedAt: nowIso,
  };

  if (params.provider === 'twitch') {
    entry.accountName = norm.accountName;
  } else {
    entry.channelName = norm.accountName;
  }

  const nextAll = { ...allIntegrations, [params.provider]: entry };
  await persistHubIntegrationsRecord(params.hubId, nextAll);
  await audit(
    ds,
    params.hubId,
    'CREATOR_INTEGRATION_CONNECTED',
    params.actorName || 'Admin',
    norm.accountName,
    { provider: params.provider, channelUrl: norm.channelUrl, verifiedOnline: publicMeta.verifiedOnline }
  );

  return { ok: true as const, provider: params.provider, integration: entry, integrations: nextAll };
}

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
