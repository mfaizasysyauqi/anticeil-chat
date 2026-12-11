import { useMemo } from 'react';
import { Rocket } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { useTranslation } from '@/core/i18n/index';
import { ActivityCard } from '@/features/apps/presentation/components/activity-card';
import { ACTIVITY_SECTIONS } from '@/features/apps/presentation/components/apps-view-data';
import type { VoiceAppDefinition } from '@/features/voice/data/voice-activities';

export interface ExploreAppsSectionProps {
  filteredApps: VoiceAppDefinition[];
  activeCategory: string;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  handleOpenDetail: (app: VoiceAppDefinition) => void;
}

export function ExploreAppsSection({
  filteredApps,
  activeCategory,
  searchQuery,
  setSearchQuery,
  handleOpenDetail,
}: ExploreAppsSectionProps) {
  const { t } = useTranslation();
  const visibleSections = useMemo(() => {
    return ACTIVITY_SECTIONS.filter((section) => {
      if (activeCategory !== 'all' && activeCategory !== section.id) {
        return false;
      }
      return true;
    });
  }, [activeCategory]);
  return (
    <>
  {filteredApps.length === 0 ? (
              <EmptyState
                icon={<Rocket className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                title={t('Tidak Ada Aktivitas Ditemukan')}
                description={
                  searchQuery
                    ? t('Tidak ada aktivitas yang cocok dengan "{{query}}". Coba kata kunci lain.', { query: searchQuery })
                    : t('Belum ada aktivitas yang tersedia di kategori ini.')
                }
                action={
                  searchQuery ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSearchQuery('')}
                      className="h-8 px-4 text-xs font-semibold cursor-pointer"
                    >
                      {t('Reset Pencarian')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              visibleSections.map((section) => {
                const SectionIcon = section.icon;
                const sectionApps = filteredApps.filter((app) => app.category === section.id);

                if (sectionApps.length === 0) return null;

                return (
                  <div key={section.id} className="space-y-3">
                    {/* Standardized Section Header */}
                    <PageSectionHeader
                      icon={SectionIcon}
                      title={t(section.title)}
                      count={sectionApps.length}
                      description={t(section.description)}
                    />

                    {/* Grid: 4 columns in desktop (xl:grid-cols-4), 2 in tablet and mobile (grid-cols-2) */}
                    <div className={SURFACE_STYLES.CARD_GRID}>
                      {sectionApps.map((app) => (
                        <ActivityCard
                          key={app.id}
                          app={app}
                          onOpenDetail={handleOpenDetail}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
    </>
  );
}
