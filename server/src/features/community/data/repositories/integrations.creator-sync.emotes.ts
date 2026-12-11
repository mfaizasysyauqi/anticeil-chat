import crypto from 'crypto';
import { kvGet, kvSet } from '../../../../core/infrastructure/db';
import { verifyCreatorChannelPublic } from './integrations.creator';
import { getCommunityRuntimeContext, getReadyDb } from './integrations.runtime';

function isValidEmoteUrl(url: string): boolean {
  const clean = String(url || '').trim();
  return clean.startsWith('https://') || clean.startsWith('http://') || clean.startsWith('data:image/');
}

export async function syncTwitchCustomEmotes(params: {
  hubId: string;
  accountName: string;
  channelUrl: string;
  explicitEmotes?: Array<{ name: string; url: string }>;
  skipPublicLookup?: boolean;
}) {
  const runtimeCtx = getCommunityRuntimeContext();
  const candidates: Array<{ name: string; url: string }> = [];

  if (Array.isArray(params.explicitEmotes)) {
    for (const item of params.explicitEmotes) {
      const cleanName = String(item?.name || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
      const cleanUrl = String(item?.url || '').trim();
      if (cleanName && isValidEmoteUrl(cleanUrl)) {
        candidates.push({ name: cleanName, url: cleanUrl });
      }
    }
  }

  if (!params.skipPublicLookup) {
    const publicMeta = await verifyCreatorChannelPublic(
      'twitch',
      { accountName: params.accountName, channelUrl: params.channelUrl },
      { fetchEmotes: true, skipLookup: false }
    );
    for (const em of publicMeta.emotes) {
      if (!candidates.some((c) => c.name.toLowerCase() === em.name.toLowerCase())) {
        candidates.push(em);
      }
    }
  }

  const ds = await getReadyDb();
  const existingEmojis: any[] = [];
  if (ds) {
    try {
      const rows = await ds.query(
        'SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1',
        [params.hubId]
      );
      existingEmojis.push(...(rows || []));
    } catch {}
  }
  const kvEmojis = await kvGet<any[]>(`colony_emojis_${params.hubId}`, []);
  const memEmojis = runtimeCtx.memoryEmojis[params.hubId] || [];
  const mergedExisting = [...existingEmojis, ...kvEmojis, ...memEmojis];

  const added: any[] = [];
  for (const cand of candidates) {
    const alreadyExists = mergedExisting.some(
      (e) => String(e?.name || '').toLowerCase() === cand.name.toLowerCase()
    );
    if (alreadyExists) continue;

    const emojiRecord = {
      id: `emj_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      hubId: params.hubId,
      name: cand.name,
      code: `:${cand.name}:`,
      url: cand.url,
      createdAt: new Date().toISOString(),
    };

    if (ds) {
      try {
        await ds.query(
          'INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())',
          [emojiRecord.id, params.hubId, emojiRecord.name, emojiRecord.code, emojiRecord.url]
        );
      } catch {}
    }

    added.push(emojiRecord);
    mergedExisting.push(emojiRecord);
  }

  if (added.length > 0) {
    const deduped = Array.from(
      new Map(mergedExisting.map((e) => [String(e.name).toLowerCase(), e])).values()
    );
    runtimeCtx.memoryEmojis[params.hubId] = deduped;
    await kvSet(`colony_emojis_${params.hubId}`, deduped);
    const hubIdx = runtimeCtx.memoryHubs.findIndex((h) => h.id === params.hubId);
    if (hubIdx >= 0) {
      runtimeCtx.memoryHubs[hubIdx].emojis = deduped;
    }
    if (ds) {
      try {
        await ds.query('UPDATE anticeil_community_hubs SET emojis = $1, updated_at = NOW() WHERE id = $2', [
          JSON.stringify(deduped),
          params.hubId,
        ]);
      } catch {}
    }
  }

  return added;
}
