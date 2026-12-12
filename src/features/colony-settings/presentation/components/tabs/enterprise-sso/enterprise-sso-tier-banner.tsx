import { Crown, CheckCircle2 } from 'lucide-react';
import { SettingsBadge, SettingsButton, SettingsCard } from '@/shared/ui/settings-ui';
import { formatPlanIdr, getPaidPlanById } from '@/shared/contracts/billing/plan-entitlements';

interface EnterpriseSsoTierBannerProps {
  isRoyal: boolean;
  isUpgrading: boolean;
  onUpgrade: () => void;
  onCancelRoyal: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function EnterpriseSsoTierBanner({
  isRoyal,
  isUpgrading,
  onUpgrade,
  onCancelRoyal,
  t,
}: EnterpriseSsoTierBannerProps) {
  if (!isRoyal) {
    return (
      <SettingsCard tone="warning" padding="lg" className="space-y-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-6 pointer-events-none opacity-[0.06] hidden sm:block">
          <Crown className="w-48 h-48 text-warning" />
        </div>

        <div className="flex flex-col sm:flex-row items-start gap-3">
          <div className="p-2.5 sm:p-3 rounded-xl border border-warning/40 text-warning bg-transparent shrink-0">
            <Crown className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-sm sm:text-base font-bold text-foreground flex items-center gap-2">
              {t('Buka Akses Tier Royal (Enterprise Sovereign)')}
            </h3>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed max-w-xl">
              {t(
                'Tier Royal didesain untuk perusahaan dan organisasi profesional. Dapatkan integrasi SSO terpusat, Domain Capture instan untuk seluruh karyawan, audit log tak terbatas, dan dukungan SLA prioritas.'
              )}
            </p>
          </div>
        </div>

        {/* Perks Grid - 1 Col on Mobile, 2 Cols on Tablet & Desktop */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-2.5 pt-1">
          <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
            <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
            <span className="truncate">{t('Zero-friction JIT onboarding via email kantor')}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
            <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
            <span className="truncate">{t('Dukungan Google Workspace, Microsoft 365, & Okta')}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
            <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
            <span className="truncate">{t('Verifikasi kepemilikan domain via DNS TXT Record')}</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-foreground/90 bg-transparent p-2.5 rounded-lg border border-border">
            <CheckCircle2 className="h-4 w-4 text-warning shrink-0" />
            <span className="truncate">{t('10x Colony Boosts gratis & unlimited cloud storage')}</span>
          </div>
        </div>

        {/* Pricing & CTA Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-warning/30">
          <div>
            <span className="text-2xs sm:text-xs text-muted-foreground">
              {t('Investasi Enterprise')}
            </span>
            <div className="text-sm sm:text-base font-bold text-foreground">
              {formatPlanIdr(getPaidPlanById('royal_enterprise').monthlyPriceIdr)}{' '}
              <span className="text-xs text-muted-foreground font-normal">
                {t('/ colony / bulan')}
              </span>
            </div>
          </div>
          <SettingsButton
            variant="warning"
            size="default"
            onClick={onUpgrade}
            disabled={isUpgrading}
            className="w-full sm:w-auto px-5"
          >
            {isUpgrading
              ? t('Mengaktifkan Tier Royal...')
              : t('Upgrade ke Tier Royal Sekarang 👑')}
          </SettingsButton>
        </div>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard
      tone="warning"
      padding="md"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3">
        <div className="p-2 sm:p-2.5 rounded-xl border border-warning/40 text-warning bg-transparent shrink-0">
          <Crown className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-foreground flex items-center gap-1.5 flex-wrap">
            <span>{t('Colony Aktif di Tier Royal 👑')}</span>
            <SettingsBadge tone="success">
              {t('Sovereign Enterprise')}
            </SettingsBadge>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            {t('Domain capture dan JIT employee auto-join diaktifkan untuk colony ini.')}
          </div>
        </div>
      </div>
      <SettingsButton
        variant="destructive"
        size="sm"
        onClick={onCancelRoyal}
        className="w-full sm:w-auto shrink-0"
      >
        {t('Batalkan Tier Royal')}
      </SettingsButton>
    </SettingsCard>
  );
}
