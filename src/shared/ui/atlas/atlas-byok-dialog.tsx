import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { hasByokAccess } from '@/shared/contracts/billing/plan-entitlements';
import type { AiProviderId } from '@/shared/contracts/atlas-agent/index';
import {
  AI_PROVIDERS,
  clearStoredProviderKey,
  getProviderMeta,
  getStoredAiConfig,
  getStoredProviderBaseUrl,
  getStoredProviderKey,
  getStoredProviderPreference,
  getVerifiedModelsForProvider,
  saveStoredProviderBaseUrl,
  saveStoredProviderKey,
  saveStoredProviderPreference,
  verifyAndFilterProviderModels,
} from '@/shared/api/atlas-agent/ai-storage';

function isAiProviderId(value: string): value is AiProviderId {
  return AI_PROVIDERS.some((provider) => provider.id === value);
}

export function useByokAccess(): boolean {
  const [allowed, setAllowed] = useState<boolean>(() => hasByokAccess());
  useEffect(() => {
    const sync = () => setAllowed(hasByokAccess());
    window.addEventListener('anticeil_subscription_changed', sync);
    return () => window.removeEventListener('anticeil_subscription_changed', sync);
  }, []);
  return allowed;
}

export function AtlasByokDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const hasAccess = useByokAccess();
  const [provider, setProvider] = useState<AiProviderId>(
    () => getStoredProviderPreference() || getStoredAiConfig().provider,
  );
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!open) return;
    setApiKey(getStoredProviderKey(provider));
    setBaseUrl(getStoredProviderBaseUrl(provider));
  }, [open, provider]);

  const meta = getProviderMeta(provider);
  const verifiedCount = getVerifiedModelsForProvider(provider).length;

  const handleVerify = async () => {
    setIsVerifying(true);
    try {
      const cleanBase = baseUrl.trim() || meta.defaultBaseUrl;
      const res = await verifyAndFilterProviderModels(provider, apiKey.trim(), cleanBase);
      if (!res.ok) {
        toast.error(res.message);
        return;
      }
      saveStoredProviderKey(provider, apiKey.trim());
      saveStoredProviderBaseUrl(provider, cleanBase);
      setVersion((v) => v + 1);
      window.dispatchEvent(new CustomEvent('anticeil_ai_models_changed'));
      toast.success(res.message);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleClear = () => {
    clearStoredProviderKey(provider);
    setApiKey('');
    setBaseUrl('');
    setVersion((v) => v + 1);
    window.dispatchEvent(new CustomEvent('anticeil_ai_models_changed'));
    toast.info(t('API key dihapus dari perangkat ini.'));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-1.5">
            <KeyRound className="size-4" />
            {t('BYOK - Pakai API Key Sendiri')}
          </DialogTitle>
          <DialogDescription>
            {t('Kunci disimpan hanya di perangkat ini (localStorage), tidak dikirim ke server Anticeil. Tersedia untuk paket Nectar VIP & Royal Enterprise.')}
          </DialogDescription>
        </DialogHeader>

        {!hasAccess ? (
          <p className="text-xs text-muted-foreground">
            {t('BYOK hanya tersedia di paket Nectar VIP dan Royal Enterprise.')}
          </p>
        ) : (
          <div className="space-y-3" key={version}>
            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">{t('Provider')}</label>
              <Select
                value={provider}
                onValueChange={(value) => {
                  if (isAiProviderId(value)) {
                    setProvider(value);
                    saveStoredProviderPreference(value);
                  }
                }}
              >
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {AI_PROVIDERS.map((item) => (
                    <SelectItem key={item.id} value={item.id} className="text-xs">
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">{t('API Key')}</label>
              <Input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={meta.keyPlaceholder}
                className="h-8 text-xs"
                autoComplete="off"
              />
            </div>

            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">
                {t('Base URL (opsional)')}
              </label>
              <Input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder={meta.defaultBaseUrl}
                className="h-8 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => void handleVerify()}
                disabled={isVerifying || (!apiKey.trim() && !meta.keyOptional)}
                className="h-8 text-xs"
              >
                {isVerifying ? (
                  <Loader2 className="size-3.5 mr-1 animate-spin" />
                ) : (
                  <KeyRound className="size-3.5 mr-1" />
                )}
                {t('Verifikasi & Simpan')}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleClear}
                className="h-8 text-xs"
              >
                <Trash2 className="size-3.5 mr-1" />
                {t('Hapus Key')}
              </Button>
            </div>

            <p className="text-2xs text-muted-foreground">
              {verifiedCount > 0
                ? t('{{count}} model {{provider}} tersimpan dan bisa dipilih di menu model.', {
                    count: verifiedCount,
                    provider: meta.shortName,
                  })
                : t('Ambil key di {{docs}} lalu tempel di atas.', { docs: meta.docsLabel })}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
