import { useEffect, useState } from 'react';
import { KeyRound, Loader2, Lock, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { hasByokAccess } from '@/shared/contracts/billing/plan-entitlements';
import { openUpgradeSubscription } from '@/shared/api/atlas-agent/ai-credits-service';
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

export function AtlasByokForm() {
  const { t } = useTranslation();
  const hasAccess = useByokAccess();
  const readOnly = !hasAccess;
  const [provider, setProvider] = useState<AiProviderId>(
    () => getStoredProviderPreference() || getStoredAiConfig().provider,
  );
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    setApiKey(getStoredProviderKey(provider));
    setBaseUrl(getStoredProviderBaseUrl(provider));
  }, [provider, version]);

  const meta = getProviderMeta(provider);
  const verifiedCount = getVerifiedModelsForProvider(provider).length;

  const handleVerify = async () => {
    if (readOnly) return;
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
    if (readOnly) return;
    clearStoredProviderKey(provider);
    setApiKey('');
    setBaseUrl('');
    setVersion((v) => v + 1);
    window.dispatchEvent(new CustomEvent('anticeil_ai_models_changed'));
    toast.info(t('API key dihapus dari perangkat ini.'));
  };

  return (
    <div className="space-y-3" key={version}>
      {readOnly && (
        <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/[0.04] p-3 text-2xs leading-relaxed text-muted-foreground">
          <Lock className="mt-px size-3.5 shrink-0 text-primary" />
          <div className="min-w-0 space-y-1.5">
            <p className="font-semibold text-foreground">
              {t('BYOK hanya bisa diubah di paket Nectar VIP dan Royal Enterprise.')}
            </p>
            <p>{t('Di paket Anda saat ini pengaturan ini hanya bisa dilihat.')}</p>
            <Button
              type="button"
              size="xs"
              onClick={() => openUpgradeSubscription('nectar_boost')}
              className="h-6 cursor-pointer px-2 text-2xs font-bold"
            >
              {t('Upgrade')}
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label className="text-2xs font-bold text-muted-foreground">{t('Provider')}</label>
        <Select
          value={provider}
          disabled={readOnly}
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
          disabled={readOnly}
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
          disabled={readOnly}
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
          disabled={readOnly || isVerifying || (!apiKey.trim() && !meta.keyOptional)}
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
          disabled={readOnly}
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
  );
}

export function AtlasByokPanel() {
  const { t } = useTranslation();
  const hasAccess = useByokAccess();

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card">
      <header className="flex items-start justify-between gap-3 border-b border-border/60 p-4 sm:p-5">
        <div className="flex min-w-0 items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <KeyRound className="size-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-foreground">{t('API Key Sendiri (BYOK)')}</h2>
            <p className="mt-0.5 text-2xs leading-relaxed text-muted-foreground">
              {t('Kunci disimpan hanya di perangkat ini (localStorage), tidak dikirim ke server Anticeil. Tersedia untuk paket Nectar VIP & Royal Enterprise.')}
            </p>
          </div>
        </div>
        {!hasAccess && (
          <Badge variant="secondary" className="shrink-0 px-2 py-0.5 text-2xs font-bold">
            <Lock className="size-3" />
            {t('Hanya lihat')}
          </Badge>
        )}
      </header>
      <div className="p-4">
        <AtlasByokForm />
      </div>
    </section>
  );
}
