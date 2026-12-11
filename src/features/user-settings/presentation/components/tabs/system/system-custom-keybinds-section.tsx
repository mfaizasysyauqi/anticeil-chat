import { useState } from 'react';
import { AlertCircle, Info, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { SystemSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface SystemCustomKeybindsSectionProps {
  customKeybinds: SystemSettings['customKeybinds'];
  updateAndPersistKeybinds: (updater: (prev: SystemSettings['customKeybinds']) => SystemSettings['customKeybinds']) => void;
  isSystemHelperInstalled: boolean;
  setIsSystemHelperInstalled: (val: boolean) => void;
  isDesktopApp: boolean;
  persistSystem: (partial: Partial<SystemSettings>) => void;
}

export function SystemCustomKeybindsSection({
  customKeybinds,
  updateAndPersistKeybinds,
  isSystemHelperInstalled,
  setIsSystemHelperInstalled,
  isDesktopApp,
  persistSystem,
}: SystemCustomKeybindsSectionProps) {
  const { t } = useTranslation();
  const [recordingKeybindId, setRecordingKeybindId] = useState<string | null>(null);
  return (
            <div id="system-custom-keybinds" className="scroll-mt-6 space-y-6 pt-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-foreground">{t('Custom Keybinds')}</h2>
                  <p className="text-2xs text-muted-foreground mt-1 max-w-xl">
                    {t(
                      'Keybinds are custom keyboard shortcuts that let you perform specific actions in Anticeil without needing to click through menus.',
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const newId = `kb-${Date.now()}`;
                    updateAndPersistKeybinds((prev) => [
                      ...prev,
                      {
                        id: newId,
                        action: 'Push to Talk',
                        keybind: 'No Keybind Set',
                        enabled: true,
                      },
                    ]);
                    toast.success(t('Pintasan tombol baru ditambahkan'));
                  }}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold px-3.5 h-8.5 rounded-md shrink-0 cursor-pointer shadow-xs"
                >
                  {t('+ Add a Keybind')}
                </Button>
              </div>

              {/* Info Banner */}
              <div className="p-3 rounded-xl border border-info/30 bg-info/10 flex items-center gap-3 text-xs text-info-text">
                <Info className="w-4 h-4 shrink-0 text-info-text" />
                <span>{t('Keybinds are disabled while this page is visible.')}</span>
              </div>

              {/* Warning Banner: System Helper */}
              <div className="p-3.5 rounded-xl border border-warning/30 bg-warning/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-warning-text mt-0.5" />
                  <div>
                    <span className="text-warning-text">
                      {t("Due to system permissions, keybinds won't work in certain games. To enable, install Anticeil System Helper.")}{' '}
                    </span>
                    <span
                      onClick={() => toast.info(t('Anticeil System Helper menggunakan hook kernel berbobot ringan untuk registrasi input global.'))}
                      className="text-warning-text underline font-semibold cursor-pointer"
                    >
                      {t('Learn more')}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={!isDesktopApp}
                  title={!isDesktopApp ? t('System Helper hanya tersedia di aplikasi desktop Anticeil.') : undefined}
                  onClick={() => {
                    if (!isDesktopApp) return;
                    setIsSystemHelperInstalled(true);
                    persistSystem({ systemHelperInstalled: true });
                    toast.success(t('Anticeil System Helper berhasil dipasang!'));
                  }}
                  className="h-7 text-xs font-bold border-warning/40 text-warning-text hover:bg-warning/20 shrink-0 cursor-pointer"
                >
                  {isSystemHelperInstalled ? t('Installed ✓') : isDesktopApp ? t('Install') : t('Buka aplikasi desktop')}
                </Button>
              </div>

              {/* Custom Keybinds Table */}
              <div className="space-y-3">
                <div className="grid grid-cols-12 gap-3 text-xss font-bold uppercase tracking-wider text-muted-foreground px-1">
                  <div className="col-span-6">{t('Keybind Action')}</div>
                  <div className="col-span-5">{t('Keybind')}</div>
                  <div className="col-span-1 text-right">{t('')}</div>
                </div>

                <div className="space-y-2">
                  {customKeybinds.map((kb) => (
                    <div
                      key={kb.id}
                      className="grid grid-cols-12 gap-3 items-center p-3 rounded-xl border border-border/70 bg-card"
                    >
                      {/* Action selector */}
                      <div className="col-span-6">
                        <FormDropdown
                          size="sm"
                          value={kb.action}
                          onChange={(val) => {
                            updateAndPersistKeybinds((prev) =>
                              prev.map((k) => (k.id === kb.id ? { ...k, action: val } : k)),
                            );
                          }}
                          options={[
                            { value: 'Activate Overlay Chat', label: t('Activate Overlay Chat') },
                            { value: 'Push to Talk', label: t('Push to Talk') },
                            { value: 'Push to Mute', label: t('Push to Mute') },
                            { value: 'Toggle Mute', label: t('Toggle Mute') },
                            { value: 'Toggle Deafen', label: t('Toggle Deafen') },
                            { value: 'Toggle Screen Share', label: t('Toggle Screen Share') },
                            { value: 'Toggle Camera', label: t('Toggle Camera') },
                            { value: 'Toggle Soundboard', label: t('Toggle Soundboard') },
                            { value: 'Navigate to Call', label: t('Navigate to Call') },
                          ]}
                        />
                      </div>

                      {/* Keybind recorder */}
                      <div className="col-span-5 flex items-center gap-2">
                        <div className="flex-1 px-3 py-2 rounded-lg bg-muted border border-border/80 text-xs font-mono font-semibold text-foreground truncate">
                          {recordingKeybindId === kb.id ? (
                            <span className="text-primary animate-pulse">{t('Tekan kombinasi tombol...')}</span>
                          ) : (
                            kb.keybind
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            if (recordingKeybindId === kb.id) {
                              setRecordingKeybindId(null);
                            } else {
                              setRecordingKeybindId(kb.id);
                              toast.info(t('Silakan tekan tombol di keyboard'));
                              // Simulate keybind capture on next key press
                              const handler = (e: KeyboardEvent) => {
                                e.preventDefault();
                                const keys: string[] = [];
                                if (e.ctrlKey) keys.push('Ctrl');
                                if (e.altKey) keys.push('Alt');
                                if (e.shiftKey) keys.push('Shift');
                                if (!['Control', 'Alt', 'Shift'].includes(e.key)) {
                                  keys.push(e.key.toUpperCase());
                                }
                                const combo = keys.join(' + ') || 'Ctrl + Shift + X';
                                updateAndPersistKeybinds((prev) =>
                                  prev.map((k) => (k.id === kb.id ? { ...k, keybind: combo } : k)),
                                );
                                setRecordingKeybindId(null);
                                window.removeEventListener('keydown', handler);
                                toast.success(t('Pintasan tombol disimpan: {{combo}}', { combo }));
                              };
                              window.addEventListener('keydown', handler, { once: true });
                            }
                          }}
                          className={cn(
                            'h-8 text-xs font-semibold px-2.5 shrink-0 cursor-pointer',
                            recordingKeybindId === kb.id && 'bg-primary text-primary-foreground',
                          )}
                        >
                          {recordingKeybindId === kb.id ? t('Stop') : t('Record Keybind')}
                        </Button>
                      </div>

                      {/* Switch & delete */}
                      <div className="col-span-1 flex items-center justify-end gap-2">
                        <Switch
                          checked={kb.enabled}
                          onCheckedChange={(val) => {
                            updateAndPersistKeybinds((prev) =>
                              prev.map((k) => (k.id === kb.id ? { ...k, enabled: val } : k)),
                            );
                          }}
                        />
                        {customKeybinds.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              updateAndPersistKeybinds((prev) => prev.filter((k) => k.id !== kb.id));
                              toast.info(t('Pintasan tombol dihapus'));
                            }}
                            className="text-muted-foreground hover:text-destructive-text p-1 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
  );
}
