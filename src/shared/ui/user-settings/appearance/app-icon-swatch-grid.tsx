import { Lock, Check } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import {
  type AppIconDefinition,
  AnticeilAppIcon,
} from '@/shared/utils/app-icon-definitions';
import { canUseThemeTier } from '@/shared/contracts/billing/plan-entitlements';

export interface AppIconSwatchGridProps {
  icons: AppIconDefinition[];
  selectedIconId: string;
  onSelectIcon: (icon: AppIconDefinition, isUnlocked: boolean) => void;
  showTierLocks?: boolean;
  columnsClassName?: string;
  containerClassName?: string;
  badgeRingClassName?: string;
}

/**
 * Shared DRY swatch grid for Anticeil in-app icons (used in both Settings & Right Preview Sidebar).
 */
export function AppIconSwatchGrid({
  icons,
  selectedIconId,
  onSelectIcon,
  showTierLocks = false,
  columnsClassName = 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3',
  containerClassName,
  badgeRingClassName = 'ring-background',
}: AppIconSwatchGridProps) {
  return (
    <div className={cn('grid', columnsClassName, containerClassName)}>
      {icons.map((ic) => {
        const isSelected = selectedIconId === ic.id;
        const isUnlocked = canUseThemeTier(ic.tier);

        return (
          <button
            key={ic.id}
            type="button"
            onClick={() => onSelectIcon(ic, isUnlocked)}
            className={cn(
              'relative aspect-square rounded-2xl border-2 flex items-center justify-center transition-all cursor-pointer shadow-xs group',
              isSelected
                ? 'z-20 border-primary ring-2 ring-primary/40 scale-105 shadow-md'
                : 'border-border/60 hover:z-10 hover:border-foreground/50 hover:scale-105',
            )}
            title={`${ic.name} (${ic.tier.toUpperCase()})`}
            aria-label={ic.name}
            aria-pressed={isSelected}
          >
            <div className="w-full h-full rounded-panel overflow-hidden relative">
              <AnticeilAppIcon
                iconId={ic.id}
                className="w-full h-full"
                rounded="rounded-panel"
              />

              {showTierLocks && !isUnlocked && (
                <div className="absolute top-1 left-1 size-4 rounded-full bg-card/85 border border-border/60 backdrop-blur-xs flex items-center justify-center text-card-foreground z-10">
                  <Lock className="size-2.5" />
                </div>
              )}
            </div>

            {isSelected && (
              <span
                className={cn(
                  'absolute -top-1.5 -right-1.5 size-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-2xs font-bold shadow-md ring-2 z-30 pointer-events-none',
                  badgeRingClassName,
                )}
              >
                <Check className="size-3" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
