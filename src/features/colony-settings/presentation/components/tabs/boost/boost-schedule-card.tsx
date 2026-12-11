import { Clock } from 'lucide-react';
import { SettingsBadge, SettingsCard } from '@/shared/ui/settings-ui';
import type { ColonyBoostStatus } from '@/features/colonies/domain/entities/colony';
import { useTranslation } from '@/core/i18n/index';

interface BoostScheduleCardProps {
  boostStatus: ColonyBoostStatus;
  boostTier: number;
  t: (key: string, params?: Record<string, any>) => string;
}

export function BoostScheduleCard({
  boostStatus,
  boostTier,
  t,
}: BoostScheduleCardProps) {
  const { t: tx, locale } = useTranslation();

  return (
    <SettingsCard padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-primary shrink-0" />
          <div>
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('Jadwal Reset Bulanan per Boost & Level')}
            </h3>
            <p className="text-2xs text-muted-foreground">
              {t('Setiap boost berlaku 1 bulan dari tanggal aktivasi. Ketika boost berakhir, level dihitung ulang dari sisa boost yang masih aktif.')}
            </p>
          </div>
        </div>
        {boostStatus.nextResetAt && (
          <SettingsBadge tone="warning">
            {t('Reset terdekat:')}{' '}
            {new Date(boostStatus.nextResetAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </SettingsBadge>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {boostStatus.schedule.map((item, idx) => (
          <div
            key={`${item.expiresAt}_${idx}`}
            className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg border border-border text-xs"
          >
            <div className="min-w-0">
              <div className="font-semibold text-foreground">
                {tx('{{count}}x Boost • Tgl {{day}}', {
                  count: item.boostCount,
                  day: item.billingDayOfMonth,
                })}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Mulai')}{' '}
                {new Date(item.startedAt).toLocaleDateString(
                  locale === 'en' ? 'en-US' : 'id-ID',
                  {
                    day: 'numeric',
                    month: 'short',
                  },
                )}{' '}
                → {t('Reset')}{' '}
                {new Date(item.expiresAt).toLocaleDateString(
                  locale === 'en' ? 'en-US' : 'id-ID',
                  {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  },
                )}
              </div>
            </div>
            <SettingsBadge
              tone={item.isolatedTierIfExpired < boostTier ? 'warning' : 'default'}
            >
              {t('Jika reset: Lv.')} {item.isolatedTierIfExpired}
            </SettingsBadge>
          </div>
        ))}
      </div>
    </SettingsCard>
  );
}
