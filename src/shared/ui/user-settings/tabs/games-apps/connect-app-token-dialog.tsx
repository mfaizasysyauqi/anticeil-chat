import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';
import type { ConnectedPlatformItem } from '@/shared/contracts/user-settings/platforms';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';

interface ConnectAppTokenDialogProps {
  platform: ConnectedPlatformItem | null;
  onOpenChange: (open: boolean) => void;
  onConnected: () => void | Promise<void>;
}

export function ConnectAppTokenDialog({
  platform,
  onOpenChange,
  onConnected,
}: ConnectAppTokenDialogProps) {
  const { t } = useTranslation();
  const [token, setToken] = useState('');
  const [accountName, setAccountName] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (platform) {
      setToken('');
      setAccountName('');
      setBaseUrl('');
    }
  }, [platform]);

  const handleSubmit = async () => {
    if (!platform) return;

    if (!token.trim()) {
      toast.error(t('Token wajib diisi.'));
      return;
    }

    setIsSaving(true);

    try {
      await gamesAppsApi.connectAppToken(platform.id, {
        token: token.trim(),
        accountName: accountName.trim() || undefined,
        baseUrl: platform.supportsBaseUrl ? baseUrl.trim() || undefined : undefined,
      });

      await onConnected();
      toast.success(t('{{platform}} berhasil dihubungkan.', { platform: platform.name }));
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menghubungkan {{platform}}.', { platform: platform.name }));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={platform !== null} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>
            {t('Hubungkan {{platform}}', { platform: platform?.name ?? '' })}
          </DialogTitle>
          <DialogDescription>{platform ? t(platform.description) : ''}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-1">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-foreground">
              {platform?.tokenLabel ?? t('Token akses')}
            </span>
            <Input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder={platform?.tokenPlaceholder ?? ''}
              autoComplete="off"
              spellCheck={false}
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-foreground">
              {t('Nama akun (opsional)')}
            </span>
            <Input
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
              placeholder={platform?.name ?? ''}
              autoComplete="off"
            />
          </label>

          {platform?.supportsBaseUrl && (
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-foreground">
                {t('Base URL (opsional)')}
              </span>
              <Input
                value={baseUrl}
                onChange={(event) => setBaseUrl(event.target.value)}
                placeholder="https://"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving}>
            {t('Batal')}
          </Button>
          <Button onClick={handleSubmit} loading={isSaving}>
            {isSaving ? t('Menghubungkan...') : t('Hubungkan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
