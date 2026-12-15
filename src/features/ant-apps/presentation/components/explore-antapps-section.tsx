import { useMemo } from 'react';
import { Rocket } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { useTranslation } from '@/core/i18n/index';
import { AntAppCard } from '@/features/ant-apps/presentation/components/antapp-card';
import { ANTAPP_SECTIONS } from '@/features/ant-apps/presentation/components/antapps-view-data';
import type { AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';

export interface ExploreAntAppsSectionProps {
  filteredApps: AntAppDefinition[];
  activeCategory: string;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  handleOpenDetail: (app: AntAppDefinition) => void;
}

export function ExploreAntAppsSection({
  filteredApps,
  activeCategory,
  searchQuery,
  setSearchQuery,
  handleOpenDetail,
}: ExploreAntAppsSectionProps) {
  const { t } = useTranslation();
  const visibleSections = useMemo(() => {
    return ANTAPP_SECTIONS.filter((section) => {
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
                icon={<Rocket className="size-8 stroke-[1.8] text-primary/80" />}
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
                        <AntAppCard
                          key={app.id}
                          app={app}
                          onOpenDetail={handleOpenDetail}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )
}
    </>
  );
}
