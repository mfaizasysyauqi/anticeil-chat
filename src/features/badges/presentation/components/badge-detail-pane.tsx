import { Lock } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { BadgeArtwork } from '@/features/badges/presentation/components/badge-artwork';
import type { BadgeActionType, BadgeRarity, UserBadgeItem } from '@/features/badges/domain/entities/index';

const RARITY_BADGE_MAP: Record<
  BadgeRarity,
  { label: string; className: string; symbol: string }
> = {
  common: {
    label: 'COMMON',
    symbol: '●',
    className: 'border-border bg-muted/60 text-muted-foreground',
  },
  uncommon: {
    label: 'UNCOMMON',
    symbol: '◆',
    className: 'border-success/40 bg-success/10 text-success-text',
  },
  rare: {
    label: 'RARE',
    symbol: '▲',
    className: 'border-accent-indigo/50 bg-accent-indigo/15 text-accent-indigo-text',
  },
  epic: {
    label: 'EPIC',
    symbol: '◆',
    className: 'border-accent-purple/50 bg-accent-purple/15 text-accent-purple-text',
  },
  legendary: {
    label: 'LEGENDARY',
    symbol: '★',
    className: 'border-warning/50 bg-warning/15 text-warning-text',
  },
  legacy: {
    label: 'LEGACY',
    symbol: '#',
    className: 'border-accent-teal/50 bg-accent-teal/15 text-accent-teal-text',
  },
  staff: {
    label: 'STAFF',
    symbol: '✦',
    className: 'border-info/50 bg-info/15 text-info-text',
  },
};

function navigateForBadgeAction(actionType: BadgeActionType | undefined, onClose: () => void) {
  if (!actionType) return;
  onClose();
  if (actionType === 'nectar') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
  } else if (actionType === 'boost') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'boost' } }));
  } else if (actionType === 'gifts') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'gifts' } }));
  } else if (actionType === 'games') {
    window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'registered_games' } }));
  } else if (actionType === 'shop') {
    window.dispatchEvent(new CustomEvent('anticeil_close_user_settings'));
    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'shop' }));
  } else if (actionType === 'quests') {
    window.dispatchEvent(new CustomEvent('anticeil_close_user_settings'));
    window.dispatchEvent(new CustomEvent('anticeil:navigate-home', { detail: 'quests' }));
  }
}

export interface BadgeDetailPaneProps {
  activeBadge: UserBadgeItem;
  onClose: () => void;
}

export function BadgeDetailPane({ activeBadge, onClose }: BadgeDetailPaneProps) {
  const { t } = useTranslation();
  const rarityInfo = activeBadge.rarity ? RARITY_BADGE_MAP[activeBadge.rarity] : null;
  const showProgressCard =
    activeBadge.tiers.length > 0 &&
    activeBadge.progress.nextThreshold !== null &&
    (activeBadge.unlocked || activeBadge.id === 'account_age');

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 sm:p-7 space-y-5">
      <div className="flex flex-col items-center text-center pt-1 space-y-2.5">
        <div className="relative flex items-center justify-center">
          <div
            className="absolute w-28 h-28 rounded-full blur-2xl opacity-35 pointer-events-none"
            style={{ backgroundColor: activeBadge.currentTierColor }}
          />
          <BadgeArtwork
            badgeId={activeBadge.id}
            tierIndex={Math.max(0, activeBadge.currentTierIndex)}
            color={activeBadge.currentTierColor}
            size="hero"
          />
        </div>

        {activeBadge.unlocked && activeBadge.tiers.length > 0 && (
          <div className="text-xs font-semibold text-foreground/85">
            {activeBadge.category}
          </div>
        )}

        <h3 className="text-2xl sm:text-[26px] font-black tracking-wide uppercase text-foreground leading-none">
          {activeBadge.title}
        </h3>

        <div className="flex items-center justify-center flex-wrap gap-1.5 text-xs text-muted-foreground">
          <span>{activeBadge.subtitle}</span>
          {rarityInfo && (
            <>
              <span>•</span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xss font-extrabold tracking-wider',
                  rarityInfo.className,
                )}
              >
                <span>{rarityInfo.symbol}</span>
                <span>{t(rarityInfo.label)}</span>
              </span>
            </>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border/70 bg-muted/35 p-4 sm:p-5 space-y-4">
        {showProgressCard && (
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-muted-foreground">
              {t('Your progress')}
            </div>
            <div className="flex items-center gap-3">
              <BadgeArtwork
                badgeId={activeBadge.id}
                tierIndex={Math.max(0, activeBadge.currentTierIndex)}
                color={activeBadge.currentTierColor}
                size="md"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="text-sm font-bold text-foreground">
                  {activeBadge.progress.remainingLabel}
                </div>
                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${Math.max(4, activeBadge.progress.percent)}%` }}
                  />
                </div>
              </div>
              {activeBadge.nextTierId && (
                <BadgeArtwork
                  badgeId={activeBadge.id}
                  tierIndex={activeBadge.currentTierIndex + 1}
                  color={activeBadge.nextTierColor || activeBadge.currentTierColor}
                  size="md"
                  locked
                />
              )}
            </div>
            <div className="h-px bg-border/60 pt-1" />
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            {activeBadge.id === 'legacy_account' && activeBadge.unlocked && (
              <div className="text-2xs font-semibold text-muted-foreground">
                {t('Legacy Badge')}
              </div>
            )}
            <p className="text-xs sm:text-[13px] font-semibold text-foreground/95 leading-relaxed">
              {activeBadge.unlocked
                ? activeBadge.description
                : activeBadge.lockedDescription}
            </p>
          </div>

          {!activeBadge.unlocked && activeBadge.actionLabel && activeBadge.actionType && (
            <Button
              type="button"
              size="sm"
              onClick={() => navigateForBadgeAction(activeBadge.actionType, onClose)}
              className={cn(
                'shrink-0 h-9 px-4 text-xs font-bold cursor-pointer',
                activeBadge.actionType === 'nectar' &&
                  'bg-gradient-to-r from-tier-nectar to-tier-nectar-end text-tier-nectar-foreground hover:opacity-95 shadow-[0_0_20px_hsl(var(--tier-nectar)/0.45)]',
              )}
            >
              {t(activeBadge.actionLabel)}
            </Button>
          )}
        </div>

        {activeBadge.tiers.length > 0 && (
          <div className="flex flex-wrap justify-center gap-y-5 gap-x-2 pt-2">
            {activeBadge.tiers.map((tier) => (
              <div
                key={tier.id}
                className="w-[calc(50%-0.5rem)] sm:w-[calc(25%-0.5rem)] flex flex-col items-center text-center gap-1.5"
              >
                <div className="h-10 flex items-center justify-center">
                  <BadgeArtwork
                    badgeId={activeBadge.id}
                    tierIndex={tier.tierIndex}
                    color={tier.color}
                    size="md"
                    locked={!tier.unlocked}
                  />
                </div>
                <div
                  className={cn(
                    'text-xs font-bold leading-tight',
                    tier.unlocked ? 'text-foreground' : 'text-muted-foreground',
                  )}
                >
                  {tier.name}
                </div>
                <div className="inline-flex items-center gap-1 text-2xs text-muted-foreground leading-none">
                  {!tier.unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                  <span>{tier.requirementLabel}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
