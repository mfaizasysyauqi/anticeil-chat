import { env } from '../../config/env';
import { dbQuery, kvGet, kvSet } from '../../infrastructure/db';
import { ensureBillingTables, getSubscriptionPlanMeta, loadUserDewBalance } from '../billing/order.service';
import { BADGE_DEFINITIONS, BadgeDefinitionMeta, BadgeTierMeta, EvaluatedUserBadge, UserBadgesSummary } from './badges.definitions';
import { fetchBoostSummary, fetchGiftsSummary, fetchSubscriptionSummary, fetchUserAccountMeta } from './badges.sources';
import { addMonthsToIso, computeRarityForTier, diffMonthsAndParts, formatShortDate, loadStoredStats, saveStoredStats } from './badges.utils';

export async function getUserBadgesSummary(userId: string): Promise<UserBadgesSummary> {
  const cleanUserId = String(userId || '').trim();
  const [stored, account, sub, boost, gifts, claimedQuestsRaw, invRaw, gamesRaw, balRaw] = await Promise.all([
    loadStoredStats(cleanUserId),
    fetchUserAccountMeta(cleanUserId),
    fetchSubscriptionSummary(cleanUserId),
    fetchBoostSummary(cleanUserId),
    fetchGiftsSummary(cleanUserId),
    kvGet<any[]>(`community_quests_claimed_${cleanUserId}`, []),
    kvGet<any[]>(`community_shop_inventory_${cleanUserId}`, []),
    kvGet<any[]>(`community_games_${cleanUserId}`, []),
    loadUserDewBalance(cleanUserId),
  ]);

  const claimedQuests = Array.isArray(claimedQuestsRaw) ? claimedQuestsRaw : [];
  const inventory = Array.isArray(invRaw) ? invRaw : [];
  const registeredGames = Array.isArray(gamesRaw) ? gamesRaw : [];

  const gameSet = new Set<string>(stored.gamesPlayed.map((g) => g.trim().toLowerCase()).filter(Boolean));
  for (const g of registeredGames) {
    const name = String(g?.name || '').trim().toLowerCase();
    if (name) gameSet.add(name);
  }
  const uniqueGamesCount = gameSet.size;
  const playHours = Math.floor(stored.playtimeSeconds / 3600);
  const streamHours = Math.floor(stored.streamSeconds / 3600);
  const ageInfo = diffMonthsAndParts(account.createdAt);
  const firstDewPurchase = inventory.find((item) => {
    if (!item) return false;
    if (
      item.id === 'dew_apprentice_badge' ||
      item.id === 'orbs_apprentice_badge' ||
      item.category === 'profile_badge'
    ) {
      return true;
    }
    const txId = String(item.transactionId || '');
    if (txId.startsWith('GFT-') || item.paymentGateway === 'dew_gift') {
      return false;
    }
    if (txId.startsWith('dew_') || txId.startsWith('orb_')) {
      return true;
    }
    const dewPrice = Number(item.priceDew ?? item.priceOrbs ?? 0);
    return item.allowDew !== false && dewPrice > 0 && !item.paymentGateway;
  });
  const hasDewApprenticeItem = Boolean(firstDewPurchase);
  const dewBalance =
    typeof balRaw?.dew === 'number'
      ? balRaw.dew
      : typeof balRaw?.orbs === 'number'
      ? balRaw.orbs
      : 0;

  const hiddenSet = new Set(stored.hiddenBadges);
  const seenSet = new Set(stored.seenBadges);
  const unlockedAtMap = { ...stored.unlockedAtMap };
  let unlockedAtChanged = false;

  const evaluateMultiTierBadge = (
    def: BadgeDefinitionMeta,
    metricValue: number,
    options: {
      forceLocked?: boolean;
      unlockedSubtitle?: (tier: BadgeTierMeta) => string;
      deterministicUnlockedAt?: (tier: BadgeTierMeta) => string | null;
      formatRemaining?: (remaining: number) => string;
    } = {}
  ): EvaluatedUserBadge => {
    const unlockedTiers = options.forceLocked
      ? []
      : def.tiers.filter((t) => metricValue >= t.threshold);
    const isUnlocked = unlockedTiers.length > 0;
    const currentTier = isUnlocked ? unlockedTiers[unlockedTiers.length - 1] : null;
    const nextTier =
      def.tiers.find((t) => !isUnlocked ? true : t.tierIndex === (currentTier?.tierIndex ?? -1) + 1) ||
      null;

    const unlockKey = currentTier ? `${def.id}:${currentTier.id}` : def.id;
    let unlockedAt: string | null = null;
    if (isUnlocked && currentTier) {
      unlockedAt =
        options.deterministicUnlockedAt?.(currentTier) ||
        unlockedAtMap[unlockKey] ||
        null;
      if (!unlockedAt) {
        unlockedAt = new Date().toISOString();
        unlockedAtMap[unlockKey] = unlockedAt;
        unlockedAtChanged = true;
      } else if (!unlockedAtMap[unlockKey]) {
        unlockedAtMap[unlockKey] = unlockedAt;
        unlockedAtChanged = true;
      }
    }

    const nextThreshold = nextTier ? nextTier.threshold : null;
    const prevThreshold = currentTier ? currentTier.threshold : 0;
    const remaining = nextThreshold !== null ? Math.max(0, nextThreshold - metricValue) : 0;
    const span = nextThreshold !== null ? Math.max(1, nextThreshold - prevThreshold) : 1;
    const percent =
      nextThreshold !== null
        ? Math.min(100, Math.max(0, Math.round(((metricValue - prevThreshold) / span) * 100)))
        : 100;

    const remainingUnit = remaining === 1 ? def.unitSingular : def.unitPlural;
    const remainingLabel =
      nextThreshold !== null
        ? options.formatRemaining
          ? options.formatRemaining(remaining)
          : `${remaining} more ${remainingUnit}`
        : null;

    const rarity = currentTier
      ? computeRarityForTier(currentTier.tierIndex, def.tiers.length)
      : null;

    const unlockedDateShort = formatShortDate(unlockedAt);
    const defaultUnlockedSub = currentTier
      ? `${metricValue.toLocaleString()} ${metricValue === 1 ? def.unitSingular : def.unitPlural}${
          unlockedDateShort ? ` • Unlocked ${unlockedDateShort}` : ''
        }`
      : 'Not unlocked yet';

    const subtitle = isUnlocked
      ? options.unlockedSubtitle
        ? `${options.unlockedSubtitle(currentTier!)}${unlockedDateShort ? ` • Unlocked ${unlockedDateShort}` : ''}`
        : defaultUnlockedSub
      : 'Not unlocked yet';

    return {
      id: def.id,
      category: def.category,
      name: def.name,
      title: currentTier ? currentTier.name.toUpperCase() : def.defaultTitle,
      subtitle,
      unlocked: isUnlocked,
      visibleOnProfile: isUnlocked && !hiddenSet.has(def.id),
      isUnseen: !seenSet.has(isUnlocked && currentTier ? `${def.id}:${currentTier.id}` : def.id),
      rarity,
      unlockedAt,
      currentTierId: currentTier?.id || null,
      currentTierIndex: currentTier?.tierIndex ?? -1,
      currentTierColor: currentTier?.color || def.tiers[0]?.color || '#64748b',
      nextTierId: nextTier?.id || null,
      nextTierName: nextTier?.name || null,
      nextTierColor: nextTier?.color || null,
      description: def.description,
      lockedDescription: def.lockedDescription,
      actionType: def.actionType,
      actionLabel: def.actionLabel,
      progress: {
        currentValue: metricValue,
        nextThreshold,
        remaining,
        percent,
        remainingLabel,
      },
      tiers: def.tiers.map((t) => ({
        ...t,
        unlocked: !options.forceLocked && metricValue >= t.threshold,
      })),
    };
  };

  const evaluateSingleBadge = (
    def: BadgeDefinitionMeta,
    isUnlocked: boolean,
    metricValue: number,
    options: {
      subtitle: string;
      color: string;
      deterministicUnlockedAt?: string | null;
      target?: number;
    }
  ): EvaluatedUserBadge => {
    let unlockedAt: string | null = null;
    if (isUnlocked) {
      unlockedAt = options.deterministicUnlockedAt || unlockedAtMap[def.id] || null;
      if (!unlockedAt) {
        unlockedAt = new Date().toISOString();
        unlockedAtMap[def.id] = unlockedAt;
        unlockedAtChanged = true;
      } else if (!unlockedAtMap[def.id]) {
        unlockedAtMap[def.id] = unlockedAt;
        unlockedAtChanged = true;
      }
    }

    const target = options.target ?? 1;
    const remaining = isUnlocked ? 0 : Math.max(0, target - metricValue);
    return {
      id: def.id,
      category: def.category,
      name: def.name,
      title: def.defaultTitle,
      subtitle: isUnlocked ? options.subtitle : 'Not unlocked yet',
      unlocked: isUnlocked,
      visibleOnProfile: isUnlocked && !hiddenSet.has(def.id),
      isUnseen: !seenSet.has(def.id),
      rarity: isUnlocked ? def.rarity || null : null,
      unlockedAt,
      currentTierId: isUnlocked ? def.id : null,
      currentTierIndex: isUnlocked ? 0 : -1,
      currentTierColor: options.color,
      nextTierId: null,
      nextTierName: null,
      nextTierColor: null,
      description: def.description,
      lockedDescription: def.lockedDescription,
      actionType: def.actionType,
      actionLabel: def.actionLabel,
      progress: {
        currentValue: metricValue,
        nextThreshold: isUnlocked ? null : target,
        remaining,
        percent: isUnlocked ? 100 : Math.min(100, Math.round((metricValue / Math.max(1, target)) * 100)),
        remainingLabel: remaining > 0 ? `${remaining} ${def.unitSingular} needed` : null,
      },
      tiers: [],
    };
  };

  const evaluatedList: EvaluatedUserBadge[] = [];
  for (const def of BADGE_DEFINITIONS) {
    if (def.id === 'anticeil_staff') {
      const isStaff =
        env.isOfficialPlatformAdminEmail(account.email) ||
        String(account.platformRole || '').toUpperCase() === 'STAFF';
      if (!isStaff) continue;
      evaluatedList.push(
        evaluateSingleBadge(def, true, 1, {
          subtitle: `Anticeil Team • ${formatShortDate(account.createdAt) || 'Verified'}`,
          color: '#38bdf8',
          deterministicUnlockedAt: account.createdAt,
        })
      );
    } else if (def.id === 'game_hours') {
      evaluatedList.push(evaluateMultiTierBadge(def, playHours));
    } else if (def.id === 'stream_hours') {
      evaluatedList.push(evaluateMultiTierBadge(def, streamHours));
    } else if (def.id === 'account_age') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, ageInfo.totalMonths, {
          unlockedSubtitle: () => ageInfo.formattedDuration,
          deterministicUnlockedAt: (tier) => addMonthsToIso(account.createdAt, tier.threshold),
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
        })
      );
    } else if (def.id === 'legacy_account') {
      const hasHandle = Boolean(account.username);
      const unlockedDate = formatShortDate(account.createdAt);
      evaluatedList.push(
        evaluateSingleBadge(def, hasHandle, hasHandle ? 1 : 0, {
          subtitle: account.username
            ? `@${account.username} • ${unlockedDate ? `Unlocked ${unlockedDate}` : 'iykyk'}`
            : 'Unlocked',
          color: '#10b981',
          deterministicUnlockedAt: account.createdAt,
        })
      );
    } else if (def.id === 'quest_champion') {
      const count = claimedQuests.length;
      const badge = evaluateSingleBadge(def, count >= 1, count, {
        subtitle: `${count} ${count === 1 ? 'quest' : 'quests'} completed`,
        color: '#818cf8',
      });
      evaluatedList.push(badge);
    } else if (def.id === 'nectar_subscriber') {
      const evaluated = evaluateMultiTierBadge(def, sub.months, {
        forceLocked: !sub.isEntitled,
        unlockedSubtitle: (tier) =>
          tier.threshold === 0
            ? `${getSubscriptionPlanMeta(sub.planId).planName}`
            : `${sub.months} ${sub.months === 1 ? 'month' : 'months'} subscribed`,
        deterministicUnlockedAt: () => sub.firstSubscribedAt,
        formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
      });
      if (sub.isEntitled) {
        if (sub.planId === 'royal_enterprise') {
          evaluated.name = 'Sovereign Crown';
          evaluated.title = 'SOVEREIGN CROWN 👑';
          evaluated.currentTierColor = '#f59e0b';
        } else if (sub.planId === 'nectar_basic') {
          evaluated.name = 'Pollen Tier';
          evaluated.title = 'POLLEN 🌼';
          evaluated.currentTierColor = '#facc15';
        }
      }
      evaluatedList.push(evaluated);
    } else if (def.id === 'colony_boosting') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, boost.months, {
          forceLocked: boost.activeCount <= 0 && boost.months <= 0,
          unlockedSubtitle: () =>
            `${boost.months} ${boost.months === 1 ? 'month' : 'months'} boosting`,
          deterministicUnlockedAt: () => boost.firstBoostAt,
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'month' : 'months'}`,
        })
      );
    } else if (def.id === 'dew_apprentice') {
      const dateStr = formatShortDate(firstDewPurchase?.purchasedAt || null);
      evaluatedList.push(
        evaluateSingleBadge(def, hasDewApprenticeItem, hasDewApprenticeItem ? 1 : 0, {
          subtitle: dateStr ? `Dew Shop • Unlocked ${dateStr}` : 'Unlocked on 1st Dew Purchase',
          color: '#a855f7',
          deterministicUnlockedAt: firstDewPurchase?.purchasedAt || null,
        })
      );
    } else if (def.id === 'gifting') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, gifts.sentCount, {
          unlockedSubtitle: () =>
            `${gifts.sentCount} ${gifts.sentCount === 1 ? 'gift' : 'gifts'} sent`,
          deterministicUnlockedAt: (tier) => (tier.tierIndex === 0 ? gifts.firstGiftAt : null),
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'gift' : 'gifts'}`,
        })
      );
    } else if (def.id === 'game_variety') {
      evaluatedList.push(
        evaluateMultiTierBadge(def, uniqueGamesCount, {
          unlockedSubtitle: () =>
            `${uniqueGamesCount} ${uniqueGamesCount === 1 ? 'game' : 'games'} played`,
          formatRemaining: (rem) => `${rem} more ${rem === 1 ? 'game' : 'games'}`,
        })
      );
    }
  }

  if (unlockedAtChanged && cleanUserId && cleanUserId !== 'default-user' && cleanUserId !== 'me') {
    await saveStoredStats({
      ...stored,
      unlockedAtMap,
    }).catch(() => {});
  }

  // Sort unlocked badges according to user's saved badgeOrder (then natural order)
  const orderMap = new Map<string, number>();
  stored.badgeOrder.forEach((id, idx) => orderMap.set(id, idx));
  evaluatedList.sort((a, b) => {
    if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
    const idxA = orderMap.has(a.id) ? orderMap.get(a.id)! : 999;
    const idxB = orderMap.has(b.id) ? orderMap.get(b.id)! : 999;
    return idxA - idxB;
  });

  const unlockedCount = evaluatedList.filter((b) => b.unlocked).length;
  const unseenCount = evaluatedList.filter((b) => b.isUnseen).length;

  return {
    userId: cleanUserId,
    badges: evaluatedList,
    unlockedCount,
    unseenCount,
    dewBalance,
    stats: {
      accountCreatedAt: account.createdAt,
      accountAgeMonths: ageInfo.totalMonths,
      playtimeSeconds: stored.playtimeSeconds,
      streamSeconds: stored.streamSeconds,
      uniqueGamesCount,
      giftsSentCount: gifts.sentCount,
      questsClaimedCount: claimedQuests.length,
      activeBoostsCount: boost.activeCount,
      boostMonths: boost.months,
      subscriptionMonths: sub.months,
      hasDewApprenticeItem,
      hiddenBadges: stored.hiddenBadges,
      badgeOrder: stored.badgeOrder,
    },
  };
}
