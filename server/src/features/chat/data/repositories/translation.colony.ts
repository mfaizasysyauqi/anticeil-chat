import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../../../billing/data/repositories/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../../../community/data/repositories/boost-reset.service';
import { COLONY_LV1_AUTO_TRANSLATE_CHANNELS } from './translation.constants';

export async function getColonyBoostTierSafe(colonyId?: string | null): Promise<number> {
  const cleanId = String(colonyId || '').trim();
  if (!cleanId) return 0;

  try {
    const status = await getColonyBoostStatus(cleanId);
    if (status && typeof status.boostTier === 'number') {
      return status.boostTier;
    }
  } catch {}

  try {
    const hubs = await kvGet<any[]>('colony_hubs_kv', []);
    if (Array.isArray(hubs)) {
      const found = hubs.find((h) => String(h?.id) === cleanId);
      if (found) {
        if (typeof found.boostTier === 'number' && found.boostTier > 0) return found.boostTier;
        if (typeof found.boostsCount === 'number') return computeBoostTier(found.boostsCount);
      }
    }
  } catch {}

  try {
    const rows = await dbQuery<{ boost_tier: number; boosts_count: number }>(
      'SELECT boost_tier, boosts_count FROM anticeil_community_hubs WHERE id = $1 LIMIT 1',
      [cleanId]
    );
    if (rows[0]) {
      return Math.max(Number(rows[0].boost_tier || 0), computeBoostTier(Number(rows[0].boosts_count || 0)));
    }
  } catch {}

  return 0;
}

export async function getColonyAutoTranslateChannels(colonyId: string): Promise<string[]> {
  const cleanId = String(colonyId || '').trim();
  if (!cleanId) return [];
  const raw = await kvGet<{ channelIds?: string[] }>(`colony_auto_translate_channels_${cleanId}`, {
    channelIds: [],
  });
  return Array.isArray(raw?.channelIds)
    ? Array.from(new Set(raw.channelIds.map((c) => String(c).trim()).filter(Boolean)))
    : [];
}

export async function toggleColonyAutoTranslateChannel(params: {
  colonyId: string;
  channelId: string;
  enabled: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  statusCode?: number;
  colonyBoostTier: number;
  enabledChannels: string[];
  maxChannels: number | null;
}> {
  const colonyBoostTier = await getColonyBoostTierSafe(params.colonyId);
  if (colonyBoostTier < 1) {
    return {
      ok: false,
      error: 'AUTO_TRANSLATE_REQUIRES_COLONY_BOOST',
      statusCode: 403,
      colonyBoostTier,
      enabledChannels: [],
      maxChannels: 0,
    };
  }

  const maxChannels = colonyBoostTier >= 2 ? null : COLONY_LV1_AUTO_TRANSLATE_CHANNELS;
  const current = await getColonyAutoTranslateChannels(params.colonyId);

  let next = current;
  if (params.enabled) {
    if (!current.includes(params.channelId)) {
      if (maxChannels !== null && current.length >= maxChannels) {
        return {
          ok: false,
          error: 'COLONY_AUTO_TRANSLATE_SLOTS_FULL',
          statusCode: 403,
          colonyBoostTier,
          enabledChannels: current,
          maxChannels,
        };
      }
      next = [...current, params.channelId];
    }
  } else {
    next = current.filter((c) => c !== params.channelId);
  }

  await kvSet(`colony_auto_translate_channels_${params.colonyId}`, {
    channelIds: next,
    updatedAt: new Date().toISOString(),
  });

  return {
    ok: true,
    colonyBoostTier,
    enabledChannels: next,
    maxChannels,
  };
}
