import { Check, Award } from 'lucide-react';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { useTranslation } from '@/core/i18n/index';
import type { QuestItem } from '@/features/quests/data/datasources/quests-api';

export interface QuestsClaimedListProps {
  claimedQuests: QuestItem[];
}

export function QuestsClaimedList({ claimedQuests }: QuestsClaimedListProps) {
  const { t, locale } = useTranslation();

  return (
    <div className="space-y-3">
      <PageSectionHeader
        icon={Award}
        title={t('Riwayat Quest yang Telah Selesai')}
        count={claimedQuests.length}
      >
        <div className="text-xs font-bold text-currency-dew-text flex items-center gap-1 shrink-0">
          <span>💧 {t('Total')}:</span>
          <span>+{claimedQuests.reduce((acc, q) => acc + q.rewardDew, 0)} Dew</span>
        </div>
      </PageSectionHeader>

      <div className={SURFACE_STYLES.CARD_GRID}>
        {claimedQuests.map((quest) => (
          <div
            key={quest.id}
            className="rounded-xl border border-success/30 bg-card p-4 space-y-3 shadow-xs relative overflow-hidden"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-xss font-bold text-success-text uppercase tracking-wider flex items-center gap-1">
                <Check className="w-3.5 h-3.5 stroke-[3]" />
                <span>{t('SELESAI & DIKLAIM')}</span>
              </span>
              <div className="px-2 py-0.5 rounded-full bg-currency-dew/10 text-currency-dew-text text-xs font-black">
                +{quest.rewardDew} Dew
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-foreground">{quest.title}</h4>
              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                {quest.subtitle}
              </p>
            </div>

            <div className="pt-2 border-t border-border/40 text-xss text-muted-foreground flex items-center justify-between">
              <span>{quest.promoter}</span>
              <span>
                {quest.claimedAt
                  ? new Date(quest.claimedAt).toLocaleDateString(
                      locale === 'en' ? 'en-US' : 'id-ID',
                    )
                  : t('Hari ini')}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
