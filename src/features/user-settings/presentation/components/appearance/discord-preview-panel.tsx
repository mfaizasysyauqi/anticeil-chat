import { useState } from 'react';
import { X, Heart, Zap, Sparkles, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import {
  COLOR_THEME_LIST,
  CUSTOM_THEME_ID,
  buildCustomGradient,
  getColorThemeConfig,
  getFavoriteThemes,
  toggleFavoriteTheme,
  type CustomColorThemeConfig,
} from '@/features/user-settings/utils/color-theme-definitions';
import {
  APP_ICON_LIST,
  getAppIconConfig,
} from '@/features/user-settings/utils/app-icon-definitions';
import { AppIconSwatchGrid } from '@/features/user-settings/presentation/components/appearance/app-icon-swatch-grid';
import { ColorThemeSwatchGrid } from '@/features/user-settings/presentation/components/appearance/color-theme-swatch-grid';
import { CustomThemeEditor } from '@/features/user-settings/presentation/components/appearance/custom-theme-editor';
import { canUseThemeTier, hasNectarThemeAccess } from '@/shared/contracts/billing/plan-entitlements';

export type PreviewPanelMode = 'theme' | 'custom_theme' | 'icon';

export interface DiscordPreviewPanelProps {
  mode: PreviewPanelMode;
  currentPreviewId: string;
  customThemeConfig: CustomColorThemeConfig;
  onCustomThemeChange: (next: CustomColorThemeConfig) => void;
  onSurpriseCustomTheme: () => void;
  onResetCustomTheme: () => void;
  onApplyTheme: () => void;
  onSelectPreview: (id: string) => void;
  onSwitchMode: (mode: PreviewPanelMode) => void;
  onExitPreview: () => void;
  onUnlockNectar: () => void;
}

export function DiscordPreviewPanel({
  mode,
  currentPreviewId,
  customThemeConfig,
  onCustomThemeChange,
  onSurpriseCustomTheme,
  onResetCustomTheme,
  onApplyTheme,
  onSelectPreview,
  onSwitchMode,
  onExitPreview,
  onUnlockNectar,
}: DiscordPreviewPanelProps) {
  const { t } = useTranslation();
  const favoriteKey = mode === 'icon' ? `icon:${currentPreviewId}` : `theme:${mode === 'custom_theme' ? CUSTOM_THEME_ID : currentPreviewId}`;
  const [favoriteSet, setFavoriteSet] = useState<string[]>(() => getFavoriteThemes());

  const isFavorited = favoriteSet.includes(favoriteKey);
  const handleToggleFavorite = () => {
    toggleFavoriteTheme(favoriteKey);
    setFavoriteSet(getFavoriteThemes());
  };

  const normalThemes = COLOR_THEME_LIST.filter((th) => !th.isLimitedTime);
  const normalIcons = APP_ICON_LIST.filter((ic) => !ic.isLimitedTime);
  const limitedIcons = APP_ICON_LIST.filter((ic) => ic.isLimitedTime);

  const hasNectar = hasNectarThemeAccess();
  const isCurrentUnlocked =
    mode === 'custom_theme'
      ? hasNectar
      : mode === 'theme'
      ? canUseThemeTier(getColorThemeConfig(currentPreviewId).tier)
      : canUseThemeTier(getAppIconConfig(currentPreviewId).tier);

  const headerTitle =
    mode === 'custom_theme'
      ? t('Customize your theme')
      : mode === 'theme'
      ? t('Preview Theme')
      : t('Preview App Icon');

  return (
    <aside
      className={cn(
        'fixed inset-y-0 right-0 z-[150] sm:static sm:z-auto w-80 lg:w-96 h-full shrink-0',
        'bg-sidebar text-sidebar-foreground border-l border-sidebar-border shadow-2xl',
        'flex flex-col justify-between animate-in slide-in-from-right duration-200 select-none transition-colors',
      )}
    >
      {/* 1. Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-sidebar-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="text-base font-bold text-sidebar-foreground truncate">
            {headerTitle}
          </h3>
          {mode === 'custom_theme' ? (
            <Sparkles className="size-4 text-primary shrink-0" aria-hidden="true" />
          ) : (
            <Zap className="size-4 text-primary fill-primary/20 shrink-0" aria-hidden="true" />
          )}
        </div>
        <button
          type="button"
          onClick={onExitPreview}
          className="size-7 rounded-full bg-sidebar-accent/70 hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-foreground flex items-center justify-center transition-colors cursor-pointer shrink-0"
          title={t('Close')}
          aria-label={t('Close')}
        >
          <X className="size-4" />
        </button>
      </div>

      {/* 2. Scrollable Body */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6">
        {mode === 'custom_theme' ? (
          <CustomThemeEditor
            config={customThemeConfig}
            onChange={onCustomThemeChange}
            onSurpriseMe={onSurpriseCustomTheme}
            onReset={onResetCustomTheme}
          />
        ) : mode === 'theme' ? (
          <>
            {/* Create your own theme card */}
            <div className="relative overflow-hidden rounded-2xl border border-sidebar-border bg-card text-card-foreground p-3.5 flex items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="size-10 rounded-xl bg-primary/15 text-primary border border-primary/30 flex items-center justify-center text-lg shrink-0 shadow-xs">
                  🎨
                </div>
                <div>
                  <h4 className="text-xs font-bold text-card-foreground leading-tight">
                    {t('Create your own theme')}
                  </h4>
                  <p className="text-2xs text-muted-foreground mt-0.5 leading-snug">
                    {t('Style your space with endless color combinations.')}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onSwitchMode('custom_theme')}
                className="h-7 text-xs font-bold px-3 shrink-0 cursor-pointer"
              >
                {t('Try It Out')}
              </Button>
            </div>

            {/* Color Themes Grid with Palette Tile First (DRY Shared Component) */}
            <div className="space-y-3 pt-2">
              <div>
                <div className="text-xs font-bold text-sidebar-foreground">{t('Color Themes')}</div>
                <p className="text-2xs text-muted-foreground mt-0.5">
                  {t('Get Nectar and make Anticeil yours with unique colors.')}
                </p>
              </div>

              <ColorThemeSwatchGrid
                themes={normalThemes}
                selectedThemeId={currentPreviewId}
                customGradient={buildCustomGradient(customThemeConfig.colors)}
                showTierLocks
                columnsClassName="grid-cols-4 gap-3"
                badgeRingClassName="ring-sidebar"
                onOpenCustomTheme={() => onSwitchMode('custom_theme')}
                onSelectPreset={(th) => onSelectPreview(th.id)}
              />
            </div>
          </>
        ) : (
          <>
            {/* App Icons Grid (Discord Right Sidebar Parity + DRY Shared Component) */}
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('Change the Anticeil in-app icon, only with Nectar.')}
              </p>

              <AppIconSwatchGrid
                icons={normalIcons}
                selectedIconId={currentPreviewId}
                showTierLocks
                columnsClassName="grid-cols-3 gap-3"
                badgeRingClassName="ring-sidebar"
                onSelectIcon={(ic) => onSelectPreview(ic.id)}
              />
            </div>

            {limitedIcons.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-sidebar-border/70">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-sidebar-foreground">
                      {t('Limited Time App Icon')}
                    </div>
                    {limitedIcons[0]?.badge && (
                      <span className="text-xss font-bold px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 uppercase tracking-wide shrink-0">
                        {limitedIcons[0].badge}
                      </span>
                    )}
                  </div>
                  <p className="text-2xs text-muted-foreground mt-0.5 leading-relaxed">
                    {t('Limited-time promotional Anticeil app icon.')}
                  </p>
                </div>

                <AppIconSwatchGrid
                  icons={limitedIcons}
                  selectedIconId={currentPreviewId}
                  showTierLocks
                  columnsClassName="grid-cols-3 gap-3"
                  badgeRingClassName="ring-sidebar"
                  onSelectIcon={(ic) => onSelectPreview(ic.id)}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. Footer Action Bar (Theme-aware Discord Parity) */}
      <div className="p-4 border-t border-sidebar-border bg-sidebar flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleToggleFavorite}
            className={cn(
              'size-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0',
              isFavorited
                ? 'text-primary bg-primary/15 border-primary/40'
                : 'border-sidebar-border bg-sidebar-accent/40 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground',
            )}
            title={t('Favorite')}
            aria-label={t('Favorite')}
          >
            <Heart className={cn('size-4', isFavorited ? 'fill-primary' : '')} />
          </button>

          {isCurrentUnlocked ? (
            <Button
              type="button"
              onClick={onApplyTheme}
              className="flex-1 h-10 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Check className="size-4" />
              <span>{mode === 'icon' ? t('Save') : t('Apply Theme')}</span>
            </Button>
          ) : (
            <Button
              type="button"
              onClick={onUnlockNectar}
              className="flex-1 h-10 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Zap className="size-4 fill-current" />
              <span>{mode === 'custom_theme' ? t('Get Nectar') : t('Unlock with Nectar')}</span>
            </Button>
          )}
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={onExitPreview}
          className="w-full h-9 rounded-xl text-xs font-semibold bg-sidebar-accent hover:bg-sidebar-accent/80 text-sidebar-foreground border border-sidebar-border cursor-pointer"
        >
          {mode === 'custom_theme' ? t('Back to Settings') : t('Exit Preview')}
        </Button>
      </div>
    </aside>
  );
}
