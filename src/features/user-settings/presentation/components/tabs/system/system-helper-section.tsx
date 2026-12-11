import { Button } from '@/shared/ui/button';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { SystemSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface SystemHelperSectionProps {
  isDesktopApp: boolean;
  isSystemHelperInstalled: boolean;
  setIsSystemHelperInstalled: (val: boolean) => void;
  persistSystem: (partial: Partial<SystemSettings>) => void;
}

export function SystemHelperSection({
  isDesktopApp,
  isSystemHelperInstalled,
  setIsSystemHelperInstalled,
  persistSystem,
}: SystemHelperSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="system-helper" className="scroll-mt-6 space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('System Helper')}</h2>
              </div>

              <div className={cn('flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4', SURFACE_STYLES.CARD_SETTING)}>
                <div>
                  <div className="text-xs font-bold text-foreground">{t('Anticeil System Helper')}</div>
                  <div className="text-2xs text-muted-foreground mt-0.5 max-w-lg leading-relaxed">
                    {t(
                      "Improves Anticeil's functionality across games and apps. Helps ensure things like keybinds and other features work reliably.",
                    )}{' '}
                    <span
                      onClick={() => toast.info(t('System helper menyediakan integrasi hooks sistem OS yang aman.'))}
                      className="text-primary hover:underline cursor-pointer font-medium"
                    >
                      {t('Learn more')}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  disabled={!isDesktopApp}
                  title={!isDesktopApp ? t('System Helper hanya tersedia di aplikasi desktop Anticeil.') : undefined}
                  onClick={() => {
                    if (!isDesktopApp) return;
                    setIsSystemHelperInstalled(true);
                    persistSystem({ systemHelperInstalled: true });
                    toast.success(t('Anticeil System Helper berhasil dipasang!'));
                  }}
                  className={cn(
                    'text-xs font-bold px-5 h-9 rounded-md shrink-0 cursor-pointer transition-all shadow-xs',
                    isSystemHelperInstalled
                      ? 'bg-success-solid hover:bg-success-solid/90 text-success-foreground'
                      : 'bg-primary hover:bg-primary/90 text-primary-foreground',
                  )}
                >
                  {isSystemHelperInstalled ? t('Installed ✓') : isDesktopApp ? t('Install') : t('Buka aplikasi desktop')}
                </Button>
              </div>
            </div>
  );
}
