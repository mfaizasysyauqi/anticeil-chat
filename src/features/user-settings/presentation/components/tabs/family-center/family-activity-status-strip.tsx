import { Shield, Sliders, Clock, Coins } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import type { FamilyActivitySummary } from '@/features/user-settings/data/datasources/security-api';

export type CategoryKey =
  | 'friends'
  | 'colonies'
  | 'contacts'
  | 'calls'
  | 'purchases'
  | 'gifts'
  | 'reports';

interface FamilyActivityStatusStripProps {
  activity: FamilyActivitySummary | null;
  isGuardianViewing: boolean;
  onOpenControls: (teenId: string) => void;
}

export function FamilyActivityStatusStrip({
  activity,
  isGuardianViewing,
  onOpenControls,
}: FamilyActivityStatusStripProps) {
  const { t, locale } = useTranslation();
  const spendingCap = activity?.activeRestrictions?.spendingCap;
  const spentPct =
    spendingCap?.enabled && spendingCap.monthlyCapIdr && spendingCap.monthlyCapIdr > 0
      ? Math.min(100, Math.round((spendingCap.monthlySpentIdr / spendingCap.monthlyCapIdr) * 100))
      : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="p-3.5 rounded-xl border border-success/30 bg-success/10 flex items-start gap-3">
        <Shield className="w-4 h-4 text-success-text shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <div className="text-xs font-bold text-success-text">
            {t('Privasi Pesan & Berbagi Transparan')}
          </div>
          <p className="text-2xs text-muted-foreground leading-relaxed">
            {activity?.transparentNotice ||
              t('Wali dan remaja melihat ringkasan yang persis sama. Isi pesan chat, voice, dan video call tidak pernah ditampilkan.')}
          </p>
        </div>
      </div>

      <div className="p-3.5 rounded-xl border border-border bg-card flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Coins className="w-4 h-4 text-warning-text" />
            <span>{t('Pengawasan Batas Waktu & Belanja')}</span>
          </div>
          {isGuardianViewing && activity?.member?.id && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpenControls(activity.member.id)}
              className="h-6 px-2 text-xss font-semibold gap-1 cursor-pointer"
            >
              <Sliders className="w-3 h-3" />
              <span>{t('Atur Kontrol')}</span>
            </Button>
          )}
        </div>

        <div className="space-y-1.5 text-2xs text-muted-foreground">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {t('Waktu Layar Hari Ini')}
            </span>
            <span className="font-semibold text-foreground">
              {activity?.activeRestrictions?.dailyLimitMinutes
                ? `${activity.activeRestrictions.usedMinutesToday} / ${activity.activeRestrictions.dailyLimitMinutes} ${t('mnt')}`
                : `${activity?.activeRestrictions?.usedMinutesToday ?? 0} ${t('mnt')} (${t('Tidak dibatasi')})`}
            </span>
          </div>

          {spendingCap?.enabled && spendingCap.monthlyCapIdr ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span>{t('Belanja Bulan Ini (Shop/Hadiah)')}</span>
                <span className="font-semibold text-foreground">
                  Rp {spendingCap.monthlySpentIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')} / Rp{' '}
                  {spendingCap.monthlyCapIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    spentPct >= 100
                      ? 'bg-destructive'
                      : spentPct >= 75
                      ? 'bg-warning'
                      : 'bg-success',
                  )}
                  style={{ width: `${spentPct}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <span>{t('Batas Belanja Bulanan')}</span>
              <span className="text-muted-foreground">{t('Tidak aktif')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
