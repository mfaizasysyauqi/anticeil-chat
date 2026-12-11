import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

interface PrivacyE2eeSectionProps {
  voiceE2eeActive: boolean;
  onToggleE2ee: (checked: boolean) => void;
}

export function PrivacyE2eeSection({ voiceE2eeActive, onToggleE2ee }: PrivacyE2eeSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="privacy-e2e" className="space-y-4 scroll-mt-4">
      <div>
        <h3 className="text-base font-bold text-foreground mb-1">
          {t('Voice End-to-end Encryption')}
        </h3>
        <p className="text-2xs text-muted-foreground leading-relaxed">
          {t('Panggilan suara, video, dan Go Live di Anticeil menggunakan enkripsi E2EE penuh (DAVE Protocol), sedangkan pesan teks tidak memakai E2EE demi keamanan moderasi dan pencarian.')}
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
        <div className="p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-foreground">
              {t('Aktifkan Enkripsi Suara & Video (DAVE E2EE)')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed mt-0.5">
              {t('Mengamankan audio, video, dan screen share di DM, Group DM, serta Voice Channel dengan enkripsi ujung-ke-ujung dan kode verifikasi peserta.')}
            </div>
          </div>
          <Switch checked={voiceE2eeActive} onCheckedChange={onToggleE2ee} />
        </div>

        <div className="p-4 space-y-2.5 text-2xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-foreground">{t('Text Channel (Server)')}</div>
              <div className="text-muted-foreground">
                {t('Dienkripsi dalam perjalanan (TLS) dan di server (at rest), dapat diakses oleh sistem AutoMod, moderasi colony, & bot.')}
              </div>
            </div>
            <span className="shrink-0 font-mono text-xss px-2 py-0.5 rounded border border-border text-muted-foreground">
              {t('Tanpa E2EE')}
            </span>
          </div>

          <div className="border-t border-border/50 pt-2.5 flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-foreground">{t('Direct Message (DM) & Group DM (Teks)')}</div>
              <div className="text-muted-foreground">
                {t('Disimpan di server tanpa E2EE untuk kebutuhan moderasi, pelaporan penyalahgunaan (Trust & Safety), pencarian riwayat pesan, dan sinkronisasi multi-perangkat.')}
              </div>
            </div>
            <span className="shrink-0 font-mono text-xss px-2 py-0.5 rounded border border-border text-muted-foreground">
              {t('Tanpa E2EE')}
            </span>
          </div>

          <div className="border-t border-border/50 pt-2.5 flex items-start justify-between gap-4">
            <div>
              <div className="font-semibold text-foreground">{t('Voice & Video Call (DM, Group DM, & Voice Channel)')}</div>
              <div className="text-muted-foreground">
                {t('Enkripsi E2EE penuh untuk audio, kamera, & Go Live stream dengan kode verifikasi keamanan antar peserta.')}
              </div>
            </div>
            <span className={cn(
              'shrink-0 font-mono text-xss px-2 py-0.5 rounded border',
              voiceE2eeActive
                ? 'border-success/40 text-success-text'
                : 'border-border text-muted-foreground',
            )}>
              {voiceE2eeActive ? 'DAVE E2EE' : t('Nonaktif')}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
