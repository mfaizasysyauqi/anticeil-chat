import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { SystemSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface SystemGeneralSectionProps {
  autoStartApp: boolean;
  setAutoStartApp: (val: boolean) => void;
  startMinimized: boolean;
  setStartMinimized: (val: boolean) => void;
  minimizeToTray: boolean;
  setMinimizeToTray: (val: boolean) => void;
  enableHardwareAcceleration: boolean;
  setEnableHardwareAcceleration: (val: boolean) => void;
  persistSystem: (partial: Partial<SystemSettings>) => void;
}

export function SystemGeneralSection({
  autoStartApp,
  setAutoStartApp,
  startMinimized,
  setStartMinimized,
  minimizeToTray,
  setMinimizeToTray,
  enableHardwareAcceleration,
  setEnableHardwareAcceleration,
  persistSystem,
}: SystemGeneralSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="system-general" className="scroll-mt-6 space-y-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('General')}</h2>
              </div>

              <div className="space-y-4">
                {/* Auto start with OS */}
                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Automatically open Anticeil when your computer starts up')}
                  </div>
                  <Switch
                    checked={autoStartApp}
                    onCheckedChange={async (val) => {
                      setAutoStartApp(val);
                      persistSystem({ autoStartApp: val });
                      const tauriInvoke =
                        typeof window !== 'undefined'
                          ? (window as any).__TAURI_INTERNALS__?.invoke ||
                            (window as any).__TAURI__?.core?.invoke
                          : null;
                      if (tauriInvoke) {
                        try {
                          await tauriInvoke('set_autostart_enabled', { enabled: val });
                          toast.success(
                            val
                              ? t('Anticeil akan terbuka otomatis saat komputer menyala')
                              : t('Startup otomatis Anticeil dinonaktifkan'),
                          );
                        } catch {
                          toast.error(t('Gagal mengubah pengaturan startup OS'));
                        }
                      }
                    }}
                  />
                </div>

                {/* Start minimized */}
                <div
                  className={cn(
                    'flex items-center justify-between py-2 border-b border-border/50 transition-opacity',
                    !autoStartApp && 'opacity-50 pointer-events-none',
                  )}
                >
                  <div>
                    <div className="text-xs font-semibold text-foreground">{t('Start Anticeil minimized')}</div>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      {t('Start Anticeil in the background, out of your way.')}
                    </div>
                  </div>
                  <Switch
                    checked={startMinimized}
                    onCheckedChange={(val) => {
                      setStartMinimized(val);
                      persistSystem({ startMinimized: val });
                    }}
                    disabled={!autoStartApp}
                  />
                </div>

                {/* Minimize to tray */}
                <div className="flex items-center justify-between py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{t('Minimize Anticeil to System Tray')}</div>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      {t('Clicking X minimizes Anticeil instead of closing it completely.')}
                    </div>
                  </div>
                  <Switch
                    checked={minimizeToTray}
                    onCheckedChange={(val) => {
                      setMinimizeToTray(val);
                      persistSystem({ minimizeToTray: val });
                    }}
                  />
                </div>

                {/* Hardware acceleration */}
                <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
                  <div>
                    <div className="text-xs font-semibold text-foreground">{t('Enable Hardware Acceleration')}</div>
                    <div className="text-2xs text-muted-foreground mt-0.5 leading-relaxed">
                      {t(
                        "Uses your GPU to make Anticeil run more smoothly. Turn this off if you're experiencing visual glitches like frame drops in games or performance problems.",
                      )}
                    </div>
                  </div>
                  <Switch
                    checked={enableHardwareAcceleration}
                    onCheckedChange={(val) => {
                      setEnableHardwareAcceleration(val);
                      persistSystem({ enableHardwareAcceleration: val });
                      toast.info(t('Perubahan Hardware Acceleration akan aktif setelah restart aplikasi.'));
                    }}
                  />
                </div>
              </div>
            </div>
  );
}
