import { useState } from 'react';
import { Loader2, Lock, Play, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { openUpgradeSubscription } from '@/shared/api/atlas-agent/ai-credits-service';
import {
  ttsByok,
  type TtsByokConfig,
  type TtsByokProviderId,
} from '@/shared/api/voice/tts-byok';
import { useByokAccess } from '@/shared/hooks/use-byok-access';
import { useTtsByokConfig } from '@/shared/hooks/use-tts-byok';

function isProviderId(value: string): value is TtsByokProviderId {
  return ttsByok.PROVIDERS.some((provider) => provider.id === value);
}

export function AtlasTtsByokForm() {
  const { t } = useTranslation();
  const hasAccess = useByokAccess();
  const readOnly = !hasAccess;
  const config = useTtsByokConfig();
  const [isTesting, setIsTesting] = useState(false);

  const update = (patch: Partial<TtsByokConfig>) => {
    if (readOnly) return;
    ttsByok.save({ ...ttsByok.read(), ...patch });
  };

  const handleTest = async () => {
    if (readOnly) return;
    setIsTesting(true);
    try {
      const result = await ttsByok.synthesize(t('Halo, ini contoh suara dari Atlas.'), { config });
      if (!result) {
        toast.error(t('Isi API key dan pilih provider TTS dulu.'));
        return;
      }
      await new Audio(result.dataUrl).play();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : t('Gagal memutar suara.'));
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <div className="space-y-3">
      {readOnly && (
        <div className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/[0.04] p-3 text-2xs leading-relaxed text-muted-foreground">
          <Lock className="mt-px size-3.5 shrink-0 text-primary" />
          <div className="min-w-0 space-y-1.5">
            <p className="font-semibold text-foreground">
              {t('BYOK hanya bisa diubah di paket Nectar dan Royal.')}
            </p>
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
        <label className="text-2xs font-bold text-muted-foreground">{t('Provider Suara')}</label>
        <Select
          value={config.provider}
          disabled={readOnly}
          onValueChange={(value) => {
            if (isProviderId(value)) update({ provider: value });
          }}
        >
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {ttsByok.PROVIDERS.map((provider) => (
              <SelectItem key={provider.id} value={provider.id} className="text-xs">
                {t(provider.name)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {config.provider !== 'kokoro' && (
        <>
          <div className="space-y-1">
            <label className="text-2xs font-bold text-muted-foreground">{t('API Key')}</label>
            <Input
              type="password"
              value={config.provider === 'google' ? config.googleKey : config.microsoftKey}
              disabled={readOnly}
              onChange={(e) =>
                update(
                  config.provider === 'google'
                    ? { googleKey: e.target.value }
                    : { microsoftKey: e.target.value },
                )
              }
              placeholder={config.provider === 'google' ? 'AIza...' : 'Azure Speech key'}
              className="h-8 text-xs"
              autoComplete="off"
            />
          </div>

          {config.provider === 'microsoft' && (
            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">{t('Region')}</label>
              <Input
                value={config.microsoftRegion}
                disabled={readOnly}
                onChange={(e) => update({ microsoftRegion: e.target.value })}
                placeholder="southeastasia"
                className="h-8 text-xs"
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-2xs font-bold text-muted-foreground">{t('Base URL')}</label>
            <Input
              value={config.provider === 'google' ? config.googleBaseUrl : config.microsoftBaseUrl}
              disabled={readOnly}
              onChange={(e) =>
                update(
                  config.provider === 'google'
                    ? { googleBaseUrl: e.target.value }
                    : { microsoftBaseUrl: e.target.value },
                )
              }
              placeholder={
                config.provider === 'google'
                  ? ttsByok.DEFAULT_BASE_URLS.google
                  : ttsByok.DEFAULT_BASE_URLS.microsoft
              }
              className="h-8 text-xs"
              autoComplete="off"
            />
            <p className="text-2xs text-muted-foreground">
              {t('Opsional - kosongkan untuk memakai endpoint resmi provider.')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">{t('Kode Bahasa')}</label>
              <Input
                value={config.languageCode}
                disabled={readOnly}
                onChange={(e) => update({ languageCode: e.target.value })}
                placeholder="id-ID"
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-2xs font-bold text-muted-foreground">{t('Nama Suara')}</label>
              <Input
                value={config.provider === 'google' ? config.googleVoice : config.microsoftVoice}
                disabled={readOnly}
                onChange={(e) =>
                  update(
                    config.provider === 'google'
                      ? { googleVoice: e.target.value }
                      : { microsoftVoice: e.target.value },
                  )
                }
                placeholder={
                  config.provider === 'google' ? 'id-ID-Standard-A' : 'id-ID-GadisNeural'
                }
                className="h-8 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => void handleTest()}
              disabled={readOnly || isTesting || !ttsByok.isConfigured(config)}
              className="h-8 text-xs"
            >
              {isTesting ? (
                <Loader2 className="size-3.5 mr-1 animate-spin" />
              ) : (
                <Play className="size-3.5 mr-1" />
              )}
              {t('Tes Suara')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => ttsByok.clearKeys()}
              disabled={readOnly}
              className="h-8 text-xs"
            >
              <Trash2 className="size-3.5 mr-1" />
              {t('Hapus Key')}
            </Button>
          </div>

          <p className="text-2xs text-muted-foreground">
            {config.provider === 'google'
              ? t('Buat API key di Google Cloud Console dengan Text-to-Speech API aktif.')
              : t('Ambil key dan region dari resource Speech di Azure Portal.')}
          </p>
        </>
      )}

      {config.provider === 'kokoro' && (
        <p className="text-2xs text-muted-foreground">
          {t('Suara TTS memakai Kokoro milik Anticeil. Pilih provider lain untuk memakai API key sendiri.')}
        </p>
      )}
    </div>
  );
}
