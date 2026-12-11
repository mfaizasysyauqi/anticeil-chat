import { Download, Loader2 } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { PrivacySettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface PrivacyDataSectionProps {
  privacySettings: PrivacySettings;
  isExportingData: boolean;
  onExportData: () => void;
  onUpdatePrivacy: (partial: Partial<PrivacySettings>, syncWidgets?: Record<string, boolean>) => void;
}

export function PrivacyDataSection({
  privacySettings,
  isExportingData,
  onExportData,
  onUpdatePrivacy,
}: PrivacyDataSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="privacy-how-we-use" className="space-y-5 scroll-mt-4">
      <h2 className="text-lg font-bold text-foreground pb-1">
        {t('Data & Privacy')}
      </h2>

      <div>
        <h3 className="text-base font-bold text-foreground mb-1">
          {t('How Anticeil Uses My Data')}
        </h3>
        <p className="text-2xs text-muted-foreground leading-relaxed mb-4">
          {t('Anticeil perlu menyimpan dan memproses sebagian data untuk memberikan layanan dasar, seperti pesan, colony yang kamu ikuti, dan pesan langsung (DM).')}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        <div className="p-4 space-y-1.5">
          <div className="text-xs font-semibold text-foreground">
            {t('Gunakan data untuk membuat Anticeil bekerja')}
          </div>
          <div className="text-2xs text-muted-foreground leading-relaxed">
            {t('Anticeil perlu menyimpan dan memproses data ini agar dapat memberikan layanan dasar.')}
          </div>
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {t('Gunakan data untuk meningkatkan Anticeil')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Izinkan Anticeil menggunakan dan memproses informasi Anda untuk memahami dan meningkatkan layanan.')}
            </div>
          </div>
          <Switch
            checked={privacySettings.useDataForImprovement}
            onCheckedChange={(checked) => onUpdatePrivacy({ useDataForImprovement: checked })}
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {t('Gunakan data untuk mempersonalisasi Anticeil')}
            </div>
            <div className="text-2xs text-muted-foreground">
              {t('Izinkan Anticeil menggunakan informasi seperti siapa yang Anda ajak bicara untuk mempersonalisasi pengalaman.')}
            </div>
          </div>
          <Switch
            checked={privacySettings.useDataForPersonalization}
            onCheckedChange={(checked) => onUpdatePrivacy({ useDataForPersonalization: checked })}
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-4">
          <div className="flex-1">
            <div className="text-xs font-semibold text-foreground mb-2">
              {t('Safe Direct Messaging')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed mb-3">
              {t('Otomatis memindai pesan langsung untuk mendeteksi konten eksplisit atau mencurigakan.')}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'safe', label: t('Scan Semua Pesan'), desc: t('Direkomendasikan') },
                { id: 'friends', label: t('Kecuali Teman'), desc: t('Scan non-teman') },
                { id: 'none', label: t('Jangan Scan'), desc: t('Matikan filter') },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdatePrivacy({ safeDirectMessaging: opt.id as any })}
                  className={cn(
                    'p-2.5 rounded-lg border text-left transition-all cursor-pointer',
                    privacySettings.safeDirectMessaging === opt.id
                      ? 'border-sidebar-primary bg-sidebar-primary/10 text-sidebar-primary font-bold'
                      : 'border-border bg-muted/30 text-muted-foreground hover:bg-muted/50',
                  )}
                >
                  <div className="text-xs">{opt.label}</div>
                  <div className="text-xss opacity-75">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-semibold text-foreground mb-1">
            {t('Minta data saya')}
          </div>
          <div className="text-2xs text-muted-foreground mb-3">
            {t('Jika Anda membutuhkan salinan data pribadi dari seluruh riwayat akun Anda, Anda bisa mendapatkannya di sini.')}
          </div>
          <Button
            size="sm"
            variant="tealSecondary"
            disabled={isExportingData}
            className="h-8 text-xs font-semibold cursor-pointer gap-2"
            onClick={onExportData}
          >
            {isExportingData ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                {t('Menyiapkan Data...')}
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                {t('Minta Data')}
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
