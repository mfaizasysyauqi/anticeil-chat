import { Sparkles, Award } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
} from '@/shared/ui/settings-ui';

interface AntAppsDirectoryQuestsViewProps {
  quests: any[];
  isLoadingQuests: boolean;
  onQuestAction: (quest: any) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AntAppsDirectoryQuestsView({
  quests,
  isLoadingQuests,
  onQuestAction,
  t,
}: AntAppsDirectoryQuestsViewProps) {
  return (
    <div className="p-6 space-y-6">
      <SettingsPageHeader
        className="border-b border-border pb-5"
        icon={<Sparkles className="size-5 text-primary" />}
        title={t('Community Quests & Dew Rewards')}
        description={t('Selesaikan tantangan aktif komunitas untuk mendapatkan hadiah Dew langsung ke saldo Anda.')}
      />

      {isLoadingQuests ? (
        <div className="text-xs text-muted-foreground py-8 text-center">{t('Memuat daftar Quest...')}</div>
      ) : quests.length === 0 ? (
        <SettingsEmptyState
          className="py-16"
          icon={<Award className="size-6" />}
          title={t('Belum Ada Quest Aktif')}
          description={t('Quest komunitas baru yang dibuat akan muncul otomatis di sini.')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {quests.map((q) => (
            <SettingsCard key={q.id} padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-foreground truncate">{q.title}</span>
                  <SettingsBadge tone="primary">+{q.rewardDew || 0} Dew</SettingsBadge>
                  <SettingsBadge tone={q.status === 'claimed' ? 'success' : 'default'}>
                    {t(q.status || 'available')}
                  </SettingsBadge>
                </div>
                <p className="text-xs text-muted-foreground">{q.description}</p>
              </div>
              <SettingsButton
                size="sm"
                variant={q.status === 'completed' ? 'primary' : 'outline'}
                disabled={q.status === 'claimed' || q.status === 'in_progress'}
                onClick={() => onQuestAction(q)}
                className="shrink-0"
              >
                {q.status === 'claimed'
                  ? t('Diklaim')
                  : q.status === 'completed'
                  ? t('Klaim Hadiah')
                  : q.status === 'in_progress'
                  ? t('Sedang Berjalan')
                  : t('Terima Quest')}
              </SettingsButton>
            </SettingsCard>
          ))}
        </div>
      )}
    </div>
  );
}
