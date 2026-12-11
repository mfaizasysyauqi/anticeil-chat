import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { cn } from '@/shared/utils/index';
import { BadgeArtwork } from '@/features/badges/presentation/components/badge-artwork';
import type { BadgeId, UserBadgeItem } from '@/features/badges/domain/entities/index';

export interface UserBadgeStripProps {
  badges: UserBadgeItem[];
  onBadgeClick?: (badgeId: BadgeId) => void;
  maxVisible?: number;
  size?: 'xs' | 'sm';
  className?: string;
}

export function UserBadgeStrip({
  badges,
  onBadgeClick,
  maxVisible = 8,
  size = 'xs',
  className,
}: UserBadgeStripProps) {
  const visibleBadges = badges
    .filter((b) => b.unlocked && b.visibleOnProfile)
    .slice(0, maxVisible);

  if (visibleBadges.length === 0) return null;

  return (
    <div
      className={cn(
        'inline-flex items-center flex-wrap gap-1 px-1.5 py-1 rounded-lg bg-card/75 border border-border/60 backdrop-blur-xs shadow-2xs w-fit',
        className,
      )}
    >
      {visibleBadges.map((badge) => {
        const iconNode = (
          <BadgeArtwork
            badgeId={badge.id}
            tierIndex={Math.max(0, badge.currentTierIndex)}
            color={badge.currentTierColor}
            size={size}
          />
        );

        return (
          <Tooltip key={badge.id} delayDuration={150}>
            <TooltipTrigger asChild>
              {onBadgeClick ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onBadgeClick(badge.id);
                  }}
                  className="p-0.5 rounded-md hover:bg-muted/80 active:scale-95 transition-all cursor-pointer flex items-center justify-center"
                  aria-label={`${badge.name}: ${badge.title}`}
                >
                  {iconNode}
                </button>
              ) : (
                <div className="p-0.5 rounded-md flex items-center justify-center">
                  {iconNode}
                </div>
              )}
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold space-y-0.5">
              <div className="text-foreground">{badge.title}</div>
              <div className="text-xss text-muted-foreground font-normal">{badge.subtitle}</div>
            </TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
}
