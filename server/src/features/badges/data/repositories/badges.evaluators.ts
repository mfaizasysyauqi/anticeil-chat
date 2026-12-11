import { BadgeDefinitionMeta, BadgeTierMeta, EvaluatedUserBadge } from './badges.definitions';
import { computeRarityForTier } from '../../domain/usecases/compute-rarity-for-tier';
import { formatShortDate } from './badges.utils';

export function createBadgeEvaluators(params: {
  hiddenSet: Set<string>;
  seenSet: Set<string>;
  unlockedAtMap: Record<string, string>;
}) {
  const { hiddenSet, seenSet, unlockedAtMap } = params;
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

  return {
    evaluateMultiTierBadge,
    evaluateSingleBadge,
    wasUnlockedAtChanged: () => unlockedAtChanged,
  };
}
