import { Globe, LineChart, Shield, Sparkles } from 'lucide-react';
import { SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';

interface CommunityOverviewActivateCardProps {
  onEnable: () => Promise<void>;
  isSaving: boolean;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CommunityOverviewActivateCard({
  onEnable,
  isSaving,
  t,
}: CommunityOverviewActivateCardProps) {
  return (
    <div className="space-y-6">
      <SettingsCard tone="primary" padding="lg" className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-foreground">
              {t('Aktifkan Community Mode')}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t('Ubah Colony biasa ini menjadi Community Colony dengan fitur lengkap untuk komunitas publik.')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <SettingsCard padding="sm" className="space-y-1">
            <Sparkles className="w-4 h-4 text-primary" />
            <div className="text-xs font-semibold text-foreground">{t('Onboarding & Rules')}</div>
            <p className="text-2xs text-muted-foreground">{t('Sambut anggota baru dengan alur aturan dan pilihan channel otomatis.')}</p>
          </SettingsCard>
          <SettingsCard padding="sm" className="space-y-1">
            <LineChart className="w-4 h-4 text-success" />
            <div className="text-xs font-semibold text-foreground">{t('Colony Insights')}</div>
            <p className="text-2xs text-muted-foreground">{t('Pantau pertumbuhan anggota, retensi, dan aktivitas harian.')}</p>
          </SettingsCard>
          <SettingsCard padding="sm" className="space-y-1">
            <Shield className="w-4 h-4 text-warning" />
            <div className="text-xs font-semibold text-foreground">{t('Safety Setup')}</div>
            <p className="text-2xs text-muted-foreground">{t('Perlindungan moderasi dan screening anggota untuk komunitas besar.')}</p>
          </SettingsCard>
        </div>

        <div className="pt-2">
          <SettingsButton
            variant="primary"
            size="default"
            onClick={onEnable}
            disabled={isSaving}
            className="px-5"
          >
            {isSaving ? t('Mengaktifkan...') : t('Aktifkan Community Mode')}
          </SettingsButton>
        </div>
      </SettingsCard>
    </div>
  );
}
