import { useTranslation } from '@/core/i18n';
import { Bell } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { notificationsApi } from '@/features/notifications/api/notifications-api';
import { toast } from 'sonner';

export interface ColonyNotificationsDialogProps {
  colonyNotifForm: any;
  setColonyNotifForm: (form: any) => void;
  notifDialogColony: any;
  setNotifDialogColony: (colony: any) => void;
  savingColonyNotif: boolean;
  setSavingColonyNotif: (saving: boolean) => void;
}

export function ColonyNotificationsDialog({
  colonyNotifForm,
  setColonyNotifForm,
  notifDialogColony,
  setNotifDialogColony,
  savingColonyNotif,
  setSavingColonyNotif,
}: ColonyNotificationsDialogProps) {
  const { t } = useTranslation();
  return (
      <Dialog
        open={Boolean(notifDialogColony)}
        onOpenChange={(open) => {
          if (!open) setNotifDialogColony(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card border-border text-foreground rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Bell className="w-4 h-4 text-primary" />
              <span>{t('Pengaturan Notifikasi Colony')}</span>
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {notifDialogColony?.name}
            </DialogDescription>
          </DialogHeader>

          {colonyNotifForm && notifDialogColony && (
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border/70 bg-muted/20">
                <div>
                  <div className="text-xs font-semibold text-foreground">
                    {t('Bisukan Colony')}
                  </div>
                  <div className="text-2xs text-muted-foreground">
                    {t('Sembunyikan notifikasi pesan baru kecuali @mention langsung.')}
                  </div>
                </div>
                <Switch
                  checked={colonyNotifForm.isMuted}
                  disabled={savingColonyNotif}
                  onCheckedChange={async (checked) => {
                    setSavingColonyNotif(true);
                    const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                      isMuted: checked,
                      muteDuration: checked ? 'forever' : null,
                      mutedUntil: null,
                    });
                    setColonyNotifForm(next);
                    setSavingColonyNotif(false);
                    toast.success(checked ? t('Colony dibisukan') : t('Colony dibunyikan kembali'));
                  }}
                />
              </div>

              {colonyNotifForm.isMuted && (
                <div className="space-y-1.5">
                  <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                    {t('Durasi Bisukan')}
                  </label>
                  <Select
                    value={colonyNotifForm.muteDuration || 'forever'}
                    onValueChange={async (val) => {
                      const mins =
                        val === '15m' ? 15 : val === '1h' ? 60 : val === '8h' ? 480 : val === '24h' ? 1440 : null;
                      const mutedUntil = mins ? new Date(Date.now() + mins * 60 * 1000).toISOString() : null;
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        isMuted: true,
                        muteDuration: val,
                        mutedUntil,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Durasi pembisuan diperbarui'));
                    }}
                  >
                    <SelectTrigger className="h-9 text-xs font-medium">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15m">{t('15 Menit')}</SelectItem>
                      <SelectItem value="1h">{t('1 Jam')}</SelectItem>
                      <SelectItem value="8h">{t('8 Jam')}</SelectItem>
                      <SelectItem value="24h">{t('24 Jam')}</SelectItem>
                      <SelectItem value="forever">{t('Sampai saya nyalakan lagi')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                  {t('Tingkat Notifikasi')}
                </label>
                <Select
                  value={colonyNotifForm.level}
                  onValueChange={async (val: 'all' | 'mentions' | 'nothing') => {
                    const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                      level: val,
                    });
                    setColonyNotifForm(next);
                    toast.success(t('Tingkat notifikasi colony diperbarui'));
                  }}
                >
                  <SelectTrigger className="h-9 text-xs font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('Semua Pesan')}</SelectItem>
                    <SelectItem value="mentions">{t('Hanya @mentions')}</SelectItem>
                    <SelectItem value="nothing">{t('Tidak Ada Notifikasi')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="rounded-xl border border-border/70 divide-y divide-border/60 overflow-hidden">
                <div className="p-3 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-foreground">
                    {t('Abaikan @everyone dan @here')}
                  </span>
                  <Switch
                    checked={colonyNotifForm.suppressEveryone}
                    onCheckedChange={async (checked) => {
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        suppressEveryone: checked,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Pengaturan disimpan'));
                    }}
                  />
                </div>
                <div className="p-3 flex items-center justify-between gap-4">
                  <span className="text-xs font-medium text-foreground">
                    {t('Abaikan semua @role mentions')}
                  </span>
                  <Switch
                    checked={colonyNotifForm.suppressRoles}
                    onCheckedChange={async (checked) => {
                      const next = await notificationsApi.updateColonyNotifications(notifDialogColony.id, {
                        suppressRoles: checked,
                      });
                      setColonyNotifForm(next);
                      toast.success(t('Pengaturan disimpan'));
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
  );
}
