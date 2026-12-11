import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export interface QuestFilterPanelProps {
  filterCategory: string;
  filterStatus: string;
  showOnlyFeatured: boolean;
  showOnlyHighReward: boolean;
  setFilterCategory: (value: string) => void;
  setFilterStatus: (value: string) => void;
  setShowOnlyFeatured: (value: boolean) => void;
  setShowOnlyHighReward: (value: boolean) => void;
}

export function QuestFilterPanel({
  filterCategory,
  filterStatus,
  showOnlyFeatured,
  showOnlyHighReward,
  setFilterCategory,
  setFilterStatus,
  setShowOnlyFeatured,
  setShowOnlyHighReward,
}: QuestFilterPanelProps) {
  const { t } = useTranslation();
  const QUEST_CATEGORY_OPTIONS = useMemo(
    () => [
      { id: 'all', label: t('Semua Kategori') },
      { id: 'game', label: t('Game & Rekreasi') },
      { id: 'activity', label: t('Aktivitas Video') },
      { id: 'social', label: t('Komunitas & Chat') },
      { id: 'profile', label: t('Profil & Kustomisasi') },
    ],
    [t]
  );

  const QUEST_STATUS_OPTIONS = useMemo(
    () => [
      { id: 'all', label: t('Semua Status') },
      { id: 'not_started', label: t('Tersedia / Belum Diambil') },
      { id: 'in_progress', label: t('Sedang Berjalan') },
      { id: 'completed', label: t('Siap Diklaim') },
    ],
    [t]
  );
  return (
      <div className="space-y-6">
        {/* 1. Kategori Quest */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
            {t('Kategori Quest')}
          </h4>
          <div className="space-y-1.5">
            {QUEST_CATEGORY_OPTIONS.map((opt) => {
              const isSelected = filterCategory === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterCategory(opt.id)}
                  className="flex items-center gap-2.5 text-xs font-medium text-foreground/90 hover:text-foreground cursor-pointer group select-none text-left w-full py-0.5"
                >
                  <div
                    className={cn(
                      'size-4 rounded-[4px] border flex items-center justify-center transition-colors shrink-0',
                      isSelected
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-muted-foreground/40 bg-muted/20 group-hover:border-foreground/60'
                    )}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Status Quest */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
            {t('Status Quest')}
          </h4>
          <div className="space-y-1.5">
            {QUEST_STATUS_OPTIONS.map((opt) => {
              const isSelected = filterStatus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterStatus(opt.id)}
                  className="flex items-center gap-2.5 text-xs font-medium text-foreground/90 hover:text-foreground cursor-pointer group select-none text-left w-full py-0.5"
                >
                  <div
                    className={cn(
                      'size-4 rounded-[4px] border flex items-center justify-center transition-colors shrink-0',
                      isSelected
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-muted-foreground/40 bg-muted/20 group-hover:border-foreground/60'
                    )}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Tampilkan Hanya */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
            {t('Tampilkan Hanya')}
          </h4>
          <div className="space-y-1.5">
            {/* Hadiah Dew Tinggi */}
            <button
              type="button"
              onClick={() => setShowOnlyHighReward(!showOnlyHighReward)}
              className="flex items-center gap-2.5 text-xs font-medium text-foreground/90 hover:text-foreground cursor-pointer group select-none text-left w-full py-0.5"
            >
              <div
                className={cn(
                  'size-4 rounded-[4px] border flex items-center justify-center transition-colors shrink-0',
                  showOnlyHighReward
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'border-muted-foreground/40 bg-muted/20 group-hover:border-foreground/60'
                )}
              >
                {showOnlyHighReward && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <span className="truncate flex items-center gap-1.5">
                <span>{t('Hadiah Dew Tinggi (≥ 75)')}</span>
                <span>💧</span>
              </span>
            </button>

            {/* Quest Unggulan */}
            <button
              type="button"
              onClick={() => setShowOnlyFeatured(!showOnlyFeatured)}
              className="flex items-center gap-2.5 text-xs font-medium text-foreground/90 hover:text-foreground cursor-pointer group select-none text-left w-full py-0.5"
            >
              <div
                className={cn(
                  'size-4 rounded-[4px] border flex items-center justify-center transition-colors shrink-0',
                  showOnlyFeatured
                    ? 'bg-primary border-primary text-primary-foreground'
                    : 'border-muted-foreground/40 bg-muted/20 group-hover:border-foreground/60'
                )}
              >
                {showOnlyFeatured && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <span className="truncate flex items-center gap-1.5">
                <span>{t('Quest Unggulan')}</span>
                <span>⭐</span>
              </span>
            </button>
          </div>
        </div>
      </div>
    );
}
