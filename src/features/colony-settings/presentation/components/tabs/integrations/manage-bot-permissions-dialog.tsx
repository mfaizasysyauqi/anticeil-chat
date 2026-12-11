import { useState, useEffect } from 'react';
import { Trash2, Copy, Shield, Terminal, Hash, Power } from 'lucide-react';
import { SettingsButton, SettingsCard, SettingsCheckbox, SettingsFormLabel, SettingsListCard, SettingsListRow } from '@/shared/ui/settings-ui';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/shared/ui/dialog';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import type { ColonyApp, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { copyText, AVAILABLE_BOT_PERMISSIONS } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-shared';
import type { TranslateFn } from '@/features/colony-settings/presentation/components/tabs/integrations/integrations-shared';

export function ManageBotPermissionsDialog({
  managingApp,
  channels = [],
  isSaving = false,
  isRevoking = false,
  onClose,
  onSave,
  onUninstall,
  t,
}: {
  managingApp: ColonyApp | null;
  channels?: ColonyChannel[];
  isSaving?: boolean;
  isRevoking?: boolean;
  onClose: () => void;
  onSave: (
    appId: string,
    updates: { permissions: string[]; allowedChannels: string[]; enabled: boolean },
  ) => Promise<void> | void;
  onUninstall: (appId: string, appName: string) => Promise<void> | void;
  t: TranslateFn;
}) {
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [editAllowedChannels, setEditAllowedChannels] = useState<string[]>([]);
  const [editEnabled, setEditEnabled] = useState<boolean>(true);
  const [allChannelsAllowed, setAllChannelsAllowed] = useState<boolean>(true);

  useEffect(() => {
    if (managingApp) {
      setEditPermissions(
        managingApp.permissions || ['Send Messages', 'Embed Links', 'Use Slash Commands'],
      );
      setEditAllowedChannels(managingApp.allowedChannels || []);
      setAllChannelsAllowed(
        !managingApp.allowedChannels || managingApp.allowedChannels.length === 0,
      );
      setEditEnabled(managingApp.enabled !== false);
    }
  }, [managingApp]);

  return (
    <Dialog open={!!managingApp} onOpenChange={(open) => !open && onClose()}>
      {managingApp && (
        <DialogContent size="md" className="max-h-[88vh] overflow-y-auto p-0 bg-background border-border text-foreground custom-scrollbar">
          <DialogHeader className="p-6 pb-4 border-b border-border">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-transparent border border-border flex items-center justify-center text-2xl shrink-0">
                  {managingApp.icon || '🤖'}
                </div>
                <div>
                    <DialogTitle className="text-base font-bold text-foreground flex items-center gap-1.5">
                    <span>{managingApp.name}</span>
                    {managingApp.verified && (
                      <span className="text-primary text-xs font-bold" title={t('Bot Terverifikasi')}>
                        ✓
                      </span>
                    )}
                  </DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {t('Konfigurasi hak akses, izin slash command, dan batasan saluran bot.')}
                  </DialogDescription>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-transparent px-3 py-1.5 rounded-lg border border-border shrink-0">
                <Power
                  className={cn(
                    'w-3.5 h-3.5',
                    editEnabled ? 'text-success' : 'text-muted-foreground',
                  )}
                />
                <span className="text-xs font-semibold text-foreground">
                  {editEnabled ? t('Enabled') : t('Disabled')}
                </span>
                <Switch checked={editEnabled} onCheckedChange={setEditEnabled} />
              </div>
            </div>
          </DialogHeader>

          <div className="p-6 space-y-6">
            {managingApp.slashCommands && managingApp.slashCommands.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <SettingsFormLabel className="gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-primary" />
                    <span>{t('Daftar Perintah Slash')}</span>
                  </SettingsFormLabel>
                  <span className="text-2xs text-muted-foreground">
                    {t('Tersedia di obrolan via "/"')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {managingApp.slashCommands.map((cmd) => (
                    <div
                      key={cmd}
                      onClick={() => copyText(cmd, t('Perintah {{cmd}} disalin ke clipboard!', { cmd }))}
                      className="p-2 rounded-lg bg-transparent border border-border hover:border-primary/60 text-xs font-mono text-primary flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="truncate">{cmd}</span>
                      <Copy className="w-3 h-3 text-muted-foreground/60 shrink-0 ml-1" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <SettingsFormLabel className="gap-1.5">
                <Shield className="w-3.5 h-3.5 text-primary" />
                <span>{t('Izin Bot & Hak Akses Colony')}</span>
              </SettingsFormLabel>

              <SettingsListCard>
                {AVAILABLE_BOT_PERMISSIONS.map((perm) => {
                  const isChecked = editPermissions.includes(perm.id);
                  return (
                    <SettingsListRow key={perm.id} className="p-3 gap-3 hover:bg-foreground/[0.02]">
                      <div className="space-y-0.5">
                        <span className="text-xs font-bold text-foreground block">{t(perm.label)}</span>
                        <span className="text-2xs text-muted-foreground block">{t(perm.desc)}</span>
                      </div>
                      <Switch
                        checked={isChecked}
                        onCheckedChange={(checked) => {
                          setEditPermissions((prev) =>
                            checked ? [...prev, perm.id] : prev.filter((p) => p !== perm.id),
                          );
                        }}
                      />
                    </SettingsListRow>
                  );
                })}
              </SettingsListCard>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <SettingsFormLabel className="gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-warning" />
                  <span>{t('Batasan Saluran')}</span>
                </SettingsFormLabel>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {allChannelsAllowed ? t('Semua Saluran') : t('Saluran Tertentu')}
                  </span>
                  <Switch
                    checked={allChannelsAllowed}
                    onCheckedChange={(checked) => {
                      setAllChannelsAllowed(checked);
                      if (checked) setEditAllowedChannels([]);
                    }}
                  />
                </div>
              </div>

              {!allChannelsAllowed && (
                <SettingsCard padding="sm" className="max-h-40 overflow-y-auto space-y-1.5 custom-scrollbar">
                  {channels.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-2 text-center">
                      {t('Tidak ada saluran teks yang ditemukan.')}
                    </p>
                  ) : (
                    channels.map((ch) => {
                      const isSelected = editAllowedChannels.includes(ch.id);
                      return (
                        <div
                          key={ch.id}
                          onClick={() =>
                            setEditAllowedChannels((prev) =>
                              isSelected ? prev.filter((id) => id !== ch.id) : [...prev, ch.id],
                            )
                          }
                          className="flex items-center gap-2.5 p-1.5 rounded-lg hover:bg-foreground/[0.03] cursor-pointer text-xs"
                        >
                          <SettingsCheckbox
                            checked={isSelected}
                            onCheckedChange={(checked) =>
                              setEditAllowedChannels((prev) =>
                                checked ? [...prev, ch.id] : prev.filter((id) => id !== ch.id),
                              )
                            }
                          />
                          <Hash className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span className="text-foreground font-medium">{ch.name}</span>
                        </div>
                      );
                    })
                  )}
                </SettingsCard>
              )}
            </div>
          </div>

          <DialogFooter className="p-4 bg-transparent border-t border-border flex flex-row items-center justify-between">
            <SettingsButton
              variant="destructive"
              size="default"
              disabled={isRevoking}
              onClick={() => onUninstall(managingApp.id, managingApp.name)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isRevoking ? t('Mencabut...') : t('Cabut Bot dari Colony')}</span>
            </SettingsButton>

            <div className="flex items-center gap-2">
              <SettingsButton variant="outline" size="default" onClick={onClose}>
                {t('Batal')}
              </SettingsButton>
              <SettingsButton
                variant="primary"
                size="default"
                disabled={isSaving}
                onClick={() =>
                  onSave(managingApp.id, {
                    permissions: editPermissions,
                    allowedChannels: allChannelsAllowed ? [] : editAllowedChannels,
                    enabled: editEnabled,
                  })
                }
                className="px-4"
              >
                {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
              </SettingsButton>
            </div>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
