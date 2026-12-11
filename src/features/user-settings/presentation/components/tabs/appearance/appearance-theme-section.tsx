import { Palette, SlidersHorizontal, ChevronRight, Zap } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { ColorThemeSwatchGrid } from '@/features/user-settings/presentation/components/appearance/color-theme-swatch-grid';
import type { AppearanceSettings } from '@/features/user-settings/data/datasources/user-settings-api';
import {
  COLOR_THEME_LIST,
  CUSTOM_THEME_ID,
  applyColorTheme,
} from '@/features/user-settings/utils/color-theme-definitions';

export interface AppearanceThemeSectionProps {
  sameAsDeviceTheme: boolean;
  setSameAsDeviceTheme: (v: boolean) => void;
  selectedDefaultTheme: string;
  setSelectedDefaultTheme: (v: string) => void;
  selectedColorTheme: string;
  setSelectedColorTheme: (v: string) => void;
  customThemeGradient: string;
  syncThemeDevices: boolean;
  setSyncThemeDevices: (v: boolean) => void;
  applyThemeToProfiles: boolean;
  setApplyThemeToProfiles: (v: boolean) => void;
  setTheme: (theme: any) => void;
  enterPagePreview: (mode: 'theme' | 'custom_theme' | 'icon', itemId: string) => void;
  persistAppearance: (partial: Partial<AppearanceSettings>) => void;
  onNavigateSection?: (section: string) => void;
}

export function AppearanceThemeSection({
  sameAsDeviceTheme,
  setSameAsDeviceTheme,
  selectedDefaultTheme,
  setSelectedDefaultTheme,
  selectedColorTheme,
  setSelectedColorTheme,
  customThemeGradient,
  syncThemeDevices,
  setSyncThemeDevices,
  applyThemeToProfiles,
  setApplyThemeToProfiles,
  setTheme,
  enterPagePreview,
  persistAppearance,
  onNavigateSection,
}: AppearanceThemeSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="appearance-theme" className="scroll-mt-6 space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Theme')}</h2>
      </div>

      {/* Same as Device Theme */}
      <div className="flex items-center justify-between gap-4 py-1">
        <div>
          <div className="text-xs font-bold text-foreground">{t('Same as Device Theme')}</div>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t("Match your device's light or dark mode.")}
          </div>
        </div>
        <Switch
          checked={sameAsDeviceTheme}
          onCheckedChange={(val) => {
            setSameAsDeviceTheme(val);
            persistAppearance({ sameAsDeviceTheme: val });
            if (val) {
              setTheme('system');
              setSelectedDefaultTheme('system');
              persistAppearance({ sameAsDeviceTheme: val, theme: 'system', selectedDefaultTheme: 'system' });
              toast.success(t('Tema disinkronkan dengan tema perangkat'));
            }
          }}
        />
      </div>

      {/* Default Themes */}
      <div className="space-y-3 pt-1">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Default Themes')}
        </div>
        <div className="flex items-center gap-3">
          {[
            { id: 'light', label: 'Light', bg: 'bg-swatch-light', themeVal: 'light' },
            { id: 'midnight', label: 'Ash', bg: 'bg-swatch-midnight', themeVal: 'midnight' },
            { id: 'navy', label: 'Darker', bg: 'bg-swatch-darker', themeVal: 'darker' },
            { id: 'dark', label: 'Onyx', bg: 'bg-swatch-dark', themeVal: 'dark' },
            { id: 'system', label: 'Sync', bg: 'bg-surface-elevated', icon: '🔄', themeVal: 'system' },
          ].map((item) => {
            const isSelected = selectedDefaultTheme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedDefaultTheme(item.id);
                  setSelectedColorTheme('default_dark');
                  applyColorTheme('default_dark', false);
                  setTheme(item.themeVal as any);
                  window.dispatchEvent(new CustomEvent('anticeil_theme_refresh'));
                  persistAppearance({
                    selectedDefaultTheme: item.id,
                    selectedColorTheme: 'default_dark',
                    theme: item.themeVal as any,
                  });
                  toast.success(t('Tema diubah ke {{theme}}', { theme: t(item.label) }));
                }}
                className={cn(
                  'relative size-12 rounded-xl border-2 transition-all flex items-center justify-center cursor-pointer shadow-xs',
                  item.bg,
                  isSelected
                    ? 'z-20 border-primary ring-2 ring-primary/40 scale-105'
                    : 'border-border/60 hover:z-10 hover:scale-105',
                )}
                title={t(item.label)}
              >
                {item.icon ? (
                  <span className="text-sm font-bold text-muted-foreground">{item.icon}</span>
                ) : null}
                {isSelected && (
                  <span className="absolute -top-1.5 -right-1.5 size-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xss font-bold shadow-md ring-2 ring-background z-30 pointer-events-none">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Promo Card: Make your Anticeil look *juuusst* right */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-linear-to-r from-primary/15 via-card to-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="size-12 rounded-xl bg-linear-to-br from-accent-indigo via-accent-purple to-accent-pink flex items-center justify-center text-accent-indigo-foreground shadow-md shrink-0">
            <Palette className="size-6" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
              {t('Make your Anticeil look *juuusst* right')}
            </h4>
            <p className="text-2xs text-muted-foreground mt-0.5 max-w-sm">
              {t('Create your own custom theme to make Anticeil uniquely yours. Only with Nectar.')}
            </p>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={() => enterPagePreview('custom_theme', CUSTOM_THEME_ID)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-4 h-8 rounded-md shrink-0 cursor-pointer shadow-xs"
        >
          {t('Try It out')}
        </Button>
      </div>

      {/* Color Themes */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <span>{t('Color Themes')}</span>
              <Zap className="w-3.5 h-3.5 text-primary" />
            </div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Unlock more themes with')}{' '}
              <button
                type="button"
                onClick={() => onNavigateSection?.('nitro')}
                className="text-primary font-semibold hover:underline cursor-pointer"
              >
                Nectar
              </button>
              .
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const previewTargetId = COLOR_THEME_LIST.some((sw) => sw.id === selectedColorTheme)
                  ? selectedColorTheme
                  : (COLOR_THEME_LIST[0]?.id || 'mint_breeze');
                applyColorTheme(previewTargetId, true);
                enterPagePreview('theme', previewTargetId);
              }}
              className="h-8 text-xs font-semibold px-3 border-border/80 text-foreground cursor-pointer"
            >
              {t('Preview Theme')}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onNavigateSection?.('nitro');
              }}
              className="h-8 text-xs font-bold px-3 bg-linear-to-r from-tier-nectar via-tier-nectar-accent to-tier-nectar-end hover:opacity-95 text-tier-nectar-foreground shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{t('Unlock with Nectar')}</span>
            </Button>
          </div>
        </div>

        {/* Palette + Swatches Grid (Shared DRY Component) */}
        <div className="p-3.5 rounded-2xl border border-border/70 bg-muted/40">
          <ColorThemeSwatchGrid
            themes={COLOR_THEME_LIST}
            selectedThemeId={selectedColorTheme}
            customGradient={customThemeGradient}
            showTierLocks
            onOpenCustomTheme={() => enterPagePreview('custom_theme', CUSTOM_THEME_ID)}
            onSelectPreset={(sw, isUnlocked) => {
              if (isUnlocked) {
                setSelectedColorTheme(sw.id);
                applyColorTheme(sw.id, false);
                persistAppearance({ selectedColorTheme: sw.id });
                toast.success(t('Tema warna diubah ke {{theme}}', { theme: sw.name }));
              } else {
                applyColorTheme(sw.id, true);
                enterPagePreview('theme', sw.id);
                toast.info(t('Melihat pratinjau tema {{theme}}', { theme: sw.name }));
              }
            }}
          />
        </div>
      </div>

      {/* Theme Sync Options */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div className="text-xs font-semibold text-foreground">
            {t('Sync theme across my devices')}
          </div>
          <Switch
            checked={syncThemeDevices}
            onCheckedChange={(val) => {
              setSyncThemeDevices(val);
              persistAppearance({ syncThemeDevices: val });
            }}
          />
        </div>
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div className="text-xs font-semibold text-foreground">
            {t("Apply theme to other users' profiles")}
          </div>
          <Switch
            checked={applyThemeToProfiles}
            onCheckedChange={(val) => {
              setApplyThemeToProfiles(val);
              persistAppearance({ applyThemeToProfiles: val });
            }}
          />
        </div>
      </div>

      {/* Related Settings card */}
      <div className="space-y-2 pt-1">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Related Settings')}
        </div>
        <div
          onClick={() => {
            onNavigateSection?.('accessibility');
            setTimeout(() => {
              document.getElementById('accessibility-color-contrast')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
          className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card hover:bg-muted/40 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                {t('Accessibility')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Change saturation of colors, enable high-contrast mode, and more')}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
        </div>
      </div>
    </div>
  );
}
