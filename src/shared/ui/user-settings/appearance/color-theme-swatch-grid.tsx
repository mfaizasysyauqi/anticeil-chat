import { Lock, Palette, Check } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import {
  type ColorThemeDefinition,
  CUSTOM_THEME_ID,
} from '@/core/theme/color/color-theme-definitions';
import { canUseThemeTier } from '@/shared/contracts/billing/plan-entitlements';

export interface ColorThemeSwatchGridProps {
  themes: ColorThemeDefinition[];
  selectedThemeId: string;
  onSelectPreset: (theme: ColorThemeDefinition, isUnlocked: boolean) => void;
  onOpenCustomTheme: () => void;
  showTierLocks?: boolean;
  customGradient?: string;
  columnsClassName?: string;
  containerClassName?: string;
  badgeRingClassName?: string;
}

export function ColorThemeSwatchGrid({
  themes,
  selectedThemeId,
  onSelectPreset,
  onOpenCustomTheme,
  showTierLocks = false,
  customGradient,
  columnsClassName = 'grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-2.5',
  containerClassName,
  badgeRingClassName = 'ring-background',
}: ColorThemeSwatchGridProps) {
  const { t } = useTranslation();
  const isCustomSelected = selectedThemeId === CUSTOM_THEME_ID;

  return (
    <div className={cn('grid', columnsClassName, containerClassName)}>
      {/* First Tile: Customize Your Theme Palette Trigger (Discord Parity) */}
      <button
        type="button"
        onClick={onOpenCustomTheme}
        title={t('Customize your theme')}
        aria-label={t('Customize your theme')}
        className={cn(
          'relative aspect-square rounded-2xl border-2 transition-all cursor-pointer shadow-sm group',
          isCustomSelected
            ? 'z-20 border-primary ring-2 ring-primary/50 scale-105 shadow-md'
            : 'border-border/80 hover:z-10 hover:border-foreground/50 hover:scale-105',
        )}
      >
        <div
          className="w-full h-full rounded-panel overflow-hidden relative bg-card flex items-center justify-center"
          style={
            isCustomSelected && customGradient
              ? { background: customGradient }
              : undefined
          }
        >
          {isCustomSelected && customGradient && (
            <div className="absolute inset-[2px] rounded-xl bg-card/85 backdrop-blur-xs" />
          )}
          <Palette className="size-5 text-foreground relative z-10 group-hover:text-primary transition-colors" />
        </div>

        {isCustomSelected && (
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

      {/* Preset Color Theme Swatches */}
      {themes.map((sw) => {
        const isSelected = selectedThemeId === sw.id;
        const isUnlocked = canUseThemeTier(sw.tier);

        return (
          <button
            key={sw.id}
            type="button"
            onClick={() => onSelectPreset(sw, isUnlocked)}
            className={cn(
              'relative aspect-square rounded-2xl border-2 transition-all cursor-pointer shadow-sm group',
              isSelected
                ? 'z-20 border-primary ring-2 ring-primary/50 scale-105 shadow-md'
                : 'border-border/60 hover:z-10 hover:border-foreground/50 hover:scale-105',
            )}
            title={`${sw.name} (${sw.tier.toUpperCase()})`}
          >
            <div
              className="w-full h-full rounded-panel overflow-hidden relative"
              style={{ background: sw.gradient }}
            >
              {showTierLocks && !isUnlocked && (
                <div className="absolute top-1 left-1 size-4 rounded-full bg-scrim backdrop-blur-xs flex items-center justify-center text-scrim-foreground/90 z-10">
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
