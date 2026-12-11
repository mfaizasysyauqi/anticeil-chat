import crypto from 'crypto';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, kvSet } from '../../../../core/infrastructure/db';
import { getEffectiveUserPlan, type SubscriptionPlanMeta } from '../../../billing/data/repositories/order.service';
import { computeBoostTier, getColonyBoostStatus } from '../../../community/data/repositories/boost-reset.service';
import { getColonyAutoTranslateChannels, getColonyBoostTierSafe } from './translation.colony';
import { COLONY_LV1_AUTO_TRANSLATE_CHANNELS, FREE_DAILY_MANUAL_TRANSLATE_LIMIT } from './translation.constants';
import { TranslationStatusPayload } from '../../domain/entities/translation.types';

export async function getTranslationStatusForUser(params: {
  userId: string;
  colonyId?: string;
  channelId?: string;
}): Promise<TranslationStatusPayload> {
  const todayKey = new Date().toISOString().slice(0, 10);
  const plan = await getEffectiveUserPlan(params.userId).catch(() => 'free' as const);
  const isPaid = plan !== 'free';
  const saved = await kvGet<{ dateKey?: string; used?: number }>(`chat_tr_quota_${params.userId}`, {
    dateKey: todayKey,
    used: 0,
  });
  const usedToday = saved?.dateKey === todayKey ? Number(saved.used || 0) : 0;

  let colonyBoostTier = 0;
  let enabledColonyChannels: string[] = [];
  if (params.colonyId) {
    [colonyBoostTier, enabledColonyChannels] = await Promise.all([
      getColonyBoostTierSafe(params.colonyId),
      getColonyAutoTranslateChannels(params.colonyId),
    ]);
  }

  const maxColonyAutoChannels =
    colonyBoostTier >= 2 ? null : colonyBoostTier >= 1 ? COLONY_LV1_AUTO_TRANSLATE_CHANNELS : 0;
  const isChannelAutoTranslateEnabled = Boolean(
    colonyBoostTier >= 1 &&
      params.channelId &&
      (colonyBoostTier >= 2 || enabledColonyChannels.includes(params.channelId))
  );

  return {
    plan,
    manualQuotaLimit: isPaid ? null : FREE_DAILY_MANUAL_TRANSLATE_LIMIT,
    manualUsedToday: usedToday,
    manualRemaining: isPaid
      ? null
      : Math.max(0, FREE_DAILY_MANUAL_TRANSLATE_LIMIT - usedToday),
    canAutoTranslateDm: isPaid,
    colonyBoostTier,
    maxColonyAutoChannels,
    enabledColonyChannels,
    canAutoTranslateColonyChannel: colonyBoostTier >= 1,
    isChannelAutoTranslateEnabled,
  };
}
