import { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import {
  userSettingsApi,
  DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
  DEFAULT_PERMISSIONS_SETTINGS,
} from '@/features/user-settings/data/datasources/user-settings-api';
import { toast } from 'sonner';
import type { Colony } from '@/features/chat/domain/entities/chat-types';

interface SidebarColonyPrivacyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeColony: Colony;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SidebarColonyPrivacyDialog({
  open,
  onOpenChange,
  activeColony,
  t,
}: SidebarColonyPrivacyDialogProps) {
  const [allowColonyActivityShare, setAllowColonyActivityShare] = useState(true);
  const [allowColonyActivityJoin, setAllowColonyActivityJoin] = useState(true);
  const [allowColonyDms, setAllowColonyDms] = useState(true);

  useEffect(() => {
    if (!open || !activeColony?.id) return;
    const syncFromSettings = (settings: any) => {
      const ap = {
        ...DEFAULT_ACTIVITY_PRIVACY_SETTINGS,
        ...(settings?.activityPrivacy || {}),
      };
      const perms = {
        ...DEFAULT_PERMISSIONS_SETTINGS,
        ...(settings?.permissions || {}),
      };
      const cid = activeColony.id;
      const shareOverride = ap.colonyPrivacyMap?.[cid];
      const defaultShare =
        ap.shareServerScope === 'none'
          ? false
          : ap.shareServerScope === 'small'
            ? (activeColony.membersCount || 1) <= 200
            : true;
      setAllowColonyActivityShare(shareOverride !== undefined ? shareOverride : defaultShare);

      const joinOverride = ap.activityJoinOverrides?.[cid];
      const isCommunityColony =
        activeColony.isPublic !== false && activeColony.visibility !== 'private';
      const defaultJoin =
        ap.allowFriendsJoinGame || (!isCommunityColony && ap.allowVoiceParticipantsJoinGame);
      setAllowColonyActivityJoin(joinOverride !== undefined ? joinOverride : Boolean(defaultJoin));

      const dmOverride = perms.colonyDmOverrides?.[cid];
      setAllowColonyDms(dmOverride !== undefined ? dmOverride : perms.allowDmsFromServerMembers);
    };
    syncFromSettings(userSettingsApi.getCachedSettings());
    userSettingsApi.getSettings().then(syncFromSettings).catch(() => {});
  }, [open, activeColony?.id, activeColony?.membersCount, activeColony?.isPublic, activeColony?.visibility]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border-border">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Shield className="w-4 h-4 text-primary" />
            <span>{t('Pengaturan Privasi Colony')} — {activeColony.name}</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            {t('Kelola privasi aktivitas, izin bergabung ke game, dan pesan langsung khusus untuk colony ini.')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Bagikan aktivitas saya di colony ini')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Izinkan status aktivitas game dan streaming Anda terlihat oleh anggota colony ini.')}
              </div>
            </div>
            <Switch
              checked={allowColonyActivityShare}
              onCheckedChange={(checked) => {
                setAllowColonyActivityShare(checked);
                void userSettingsApi.updateSettings({
                  activityPrivacy: { colonyPrivacyMap: { [activeColony.id]: checked } } as any,
                });
                toast.success(
                  checked
                    ? t('Aktivitas dibagikan ke {{name}}', { name: activeColony.name })
                    : t('Aktivitas tidak dibagikan ke {{name}}', { name: activeColony.name }),
                );
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Izinkan Gabung Aktivitas di colony ini')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Aktifkan atau matikan bergabung langsung ke aktivitas game dari saluran suara colony ini.')}
              </div>
            </div>
            <Switch
              checked={allowColonyActivityJoin}
              onCheckedChange={(checked) => {
                setAllowColonyActivityJoin(checked);
                void userSettingsApi.updateSettings({
                  activityPrivacy: { activityJoinOverrides: { [activeColony.id]: checked } } as any,
                });
                toast.success(
                  checked
                    ? t('Gabung Aktivitas diaktifkan untuk colony ini')
                    : t('Gabung Aktivitas dinonaktifkan untuk colony ini'),
                );
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-3 rounded-xl border border-border bg-card">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-foreground">
                {t('Izinkan DM dari anggota colony ini')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Izinkan pesan langsung masuk dari anggota lain di colony ini.')}
              </div>
            </div>
            <Switch
              checked={allowColonyDms}
              onCheckedChange={(checked) => {
                setAllowColonyDms(checked);
                void userSettingsApi.updateSettings({
                  permissions: { colonyDmOverrides: { [activeColony.id]: checked } } as any,
                });
                toast.success(
                  checked
                    ? t('Pesan langsung dari anggota colony ini diizinkan')
                    : t('Pesan langsung dari anggota colony ini dibatasi'),
                );
              }}
            />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
