import { Sparkles, Check, AlertTriangle } from 'lucide-react';
import {
  SettingsCard,
  SettingsInput,
  SettingsButton,
  SettingsBanner,
} from '@/shared/ui/settings-ui';

interface SafetySimulatorCardProps {
  testMessage: string;
  onTestMessageChange: (value: string) => void;
  onRunSimulator: () => void;
  isTestingAutoMod: boolean;
  testResult: { allowed: boolean; reason?: string; rule?: string } | null;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetySimulatorCard({
  testMessage,
  onTestMessageChange,
  onRunSimulator,
  isTestingAutoMod,
  testResult,
  t,
}: SafetySimulatorCardProps) {
  return (
    <SettingsCard padding="lg" className="space-y-3">
      <div className="flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-bold text-foreground">
          {t('Simulator Uji Coba AutoMod')}
        </h3>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('Uji coba apakah sebuah pesan atau tautan akan terblokir oleh aturan AutoMod komunitas Anda.')}
      </p>

      <div className="flex items-center gap-2 pt-1">
        <SettingsInput
          value={testMessage}
          onChange={(e) => onTestMessageChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onRunSimulator();
          }}
          placeholder={t('contoh: halo @everyone ada promo free nitro atau crypto-airdrop...')}
        />
        <SettingsButton
          variant="primary"
          size="default"
          onClick={onRunSimulator}
          disabled={!testMessage.trim() || isTestingAutoMod}
          className="shrink-0"
        >
          {isTestingAutoMod ? t('Menguji...') : t('Uji Pesan')}
        </SettingsButton>
      </div>

      {testResult && (
        <SettingsBanner
          tone={testResult.allowed ? 'success' : 'destructive'}
          icon={
            testResult.allowed ? (
              <Check className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )
          }
        >
          {testResult.allowed ? (
            <>
              <span className="font-bold">{t('Lolos Pemeriksaan')}</span>: {t('Pesan ini aman dan akan diizinkan oleh AutoMod.')}
            </>
          ) : (
            <>
              <span className="font-bold">{t('Terblokir oleh AutoMod')}</span>: {testResult.reason}
            </>
          )}
        </SettingsBanner>
      )}
    </SettingsCard>
  );
}
