import { Zap } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { AppIconSwatchGrid } from '@/features/user-settings/presentation/components/appearance/app-icon-swatch-grid';
import type { AppearanceSettings } from '@/features/user-settings/data/datasources/user-settings-api';
import { APP_ICON_LIST } from '@/features/user-settings/utils/app-icon-definitions';

export interface AppearanceAppIconSectionProps {
  selectedAppIcon: string;
  setSelectedAppIcon: (v: string) => void;
  enterPagePreview: (mode: 'theme' | 'custom_theme' | 'icon', itemId: string) => void;
  persistAppearance: (partial: Partial<AppearanceSettings>) => void;
  onNavigateSection?: (section: string) => void;
}

export function AppearanceAppIconSection({
  selectedAppIcon,
  setSelectedAppIcon,
  enterPagePreview,
  persistAppearance,
  onNavigateSection,
}: AppearanceAppIconSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="appearance-app-icon" className="scroll-mt-6 space-y-6 pt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">{t('App Icon')}</h2>
          <div className="text-2xs text-muted-foreground mt-0.5">
            {t('Change the Anticeil in-app icon, only with Nectar.')}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('anticeil_app_icon_preview', {
                  detail: { icon: selectedAppIcon },
                }),
              );
              enterPagePreview('icon', selectedAppIcon);
            }}
            className="h-8 text-xs font-semibold px-3 border-border/80 text-foreground cursor-pointer"
          >
            {t('Preview Icon')}
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => onNavigateSection?.('nitro')}
            className="h-8 text-xs font-bold px-3 bg-linear-to-r from-tier-pollen via-tier-nectar-accent to-tier-nectar hover:opacity-95 text-tier-nectar-foreground shadow-sm flex items-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>{t('Unlock with Nectar')}</span>
          </Button>
        </div>
      </div>

      {/* Grid of Styled Anticeil App Icons (DRY Shared Component) */}
      <AppIconSwatchGrid
        icons={APP_ICON_LIST}
        selectedIconId={selectedAppIcon}
        showTierLocks
        onSelectIcon={(ic, isUnlocked) => {
          if (isUnlocked) {
            setSelectedAppIcon(ic.id);
            try {
              localStorage.setItem('anticeil_app_icon', ic.id);
            } catch {}
            persistAppearance({ selectedAppIcon: ic.id });
            window.dispatchEvent(
              new CustomEvent('anticeil_app_icon_changed', {
                detail: { icon: ic.id },
              }),
            );
            toast.success(t('App Icon diubah ke {{icon}}', { icon: ic.name }));
          } else {
            window.dispatchEvent(
              new CustomEvent('anticeil_app_icon_preview', {
                detail: { icon: ic.id },
              }),
            );
            enterPagePreview('icon', ic.id);
            toast.info(t('Melihat pratinjau icon {{icon}}', { icon: ic.name }));
          }
        }}
      />
    </div>
  );
}
