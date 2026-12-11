import { X, Loader2, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { BadgeArtwork } from '@/features/badges/presentation/components/badge-artwork';
import type { BadgeId, UserBadgeItem } from '@/features/badges/domain/entities/index';

export interface BadgesDirectoryPaneProps {
  isSelf: boolean;
  isLoading: boolean;
  badges: UserBadgeItem[];
  unlockedBadges: UserBadgeItem[];
  lockedBadges: UserBadgeItem[];
  activeBadgeId?: BadgeId;
  mode: 'browse' | 'customize';
  onSelectBadge: (badge: UserBadgeItem) => void;
  onToggleMode: () => void;
  onClose: () => void;
}

export function BadgesDirectoryPane({
  isSelf,
  isLoading,
  badges,
  unlockedBadges,
  lockedBadges,
  activeBadgeId,
  mode,
  onSelectBadge,
  onToggleMode,
  onClose,
}: BadgesDirectoryPaneProps) {
  const { t } = useTranslation();

  const renderTileGrid = (items: UserBadgeItem[]) => (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
      {items.map((badge) => {
        const isSelected = mode === 'browse' && activeBadgeId === badge.id;
        return (
          <button
            key={badge.id}
            type="button"
            onClick={() => onSelectBadge(badge)}
            title={badge.title}
            className={cn(
              'relative h-13 rounded-xl border flex items-center justify-center transition-all cursor-pointer',
              'bg-card/70 hover:bg-card border-border/60 hover:border-border',
              isSelected && 'ring-2 ring-primary border-primary bg-primary/10',
            )}
          >
            <BadgeArtwork
              badgeId={badge.id}
              tierIndex={Math.max(0, badge.currentTierIndex)}
              color={badge.currentTierColor}
              size="sm"
              locked={!badge.unlocked}
            />
            {isSelf && badge.isUnseen && (
              <span
                className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-background"
                aria-label={t('New badge')}
              />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <aside className="w-full md:w-[272px] shrink-0 border-b md:border-b-0 md:border-r border-border/70 bg-sidebar/60 flex flex-col min-h-0 max-h-[40vh] md:max-h-full">
      <div className="p-4 sm:p-5 flex-1 overflow-y-auto custom-scrollbar space-y-5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight text-foreground">
              {isSelf ? t('Your badges') : t('Badges')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="md:hidden h-7 w-7 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
              aria-label={t('Tutup')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Browse your badges and discover new ones you can unlock.')}
          </p>
        </div>

        {isLoading && badges.length === 0 ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <>
            {unlockedBadges.length > 0 ? (
              renderTileGrid(unlockedBadges)
            ) : (
              <div className="rounded-xl border border-dashed border-border/70 p-3 text-center text-2xs text-muted-foreground">
                {t('No badges unlocked yet. Complete milestones below to earn your first badge!')}
              </div>
            )}

            {lockedBadges.length > 0 && (
              <div className="space-y-2.5 pt-1">
                <div className="text-xs font-bold text-foreground/90">
                  {t('Available to unlock')}
                </div>
                {renderTileGrid(lockedBadges)}
              </div>
            )}
          </>
        )}
      </div>

      {isSelf && (
        <div className="p-3 border-t border-border/70 shrink-0 bg-sidebar/80">
          <Button
            type="button"
            variant={mode === 'customize' ? 'default' : 'outline'}
            size="sm"
            onClick={onToggleMode}
            className="w-full h-9 text-xs font-semibold gap-2 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t('Customize Your Badges')}</span>
          </Button>
        </div>
      )}
    </aside>
  );
}
