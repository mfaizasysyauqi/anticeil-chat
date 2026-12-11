import {
  CommunityOverviewTab,
  OnboardingTab,
  ServerInsightsTab,
  ServerTemplateTab,
  DeleteColonyTab,
} from '@/features/colony-settings/presentation/components/tabs/index';
import type { ColonySettingsTabContentProps } from '@/features/colony-settings/presentation/components/colony-settings-tab-content/types';

export function ColonySettingsCommunitySections(props: ColonySettingsTabContentProps) {
  const {
    section,
    activeColony,
    channels,
    t,
    onUpdateColony,
    onClose,
    onDeleteHub,
    onNavigateSection,
    isOwnerOrAdmin,
  } = props;

  return (
    <>
      {/* 12. COMMUNITY OVERVIEW */}
      {section === 'community-overview' && (
        <CommunityOverviewTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          onNavigateSection={onNavigateSection}
          onClose={onClose}
          t={t}
        />
      )}

      {/* 13. ONBOARDING */}
      {section === 'onboarding' && (
        <OnboardingTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 14. SERVER INSIGHTS */}
      {section === 'server-insights' && (
        <ServerInsightsTab
          activeColony={activeColony}
          channels={channels}
          t={t}
        />
      )}

      {/* 15. SERVER TEMPLATE */}
      {section === 'server-template' && (
        <ServerTemplateTab
          activeColony={activeColony}
          channels={channels}
          onUpdateColony={onUpdateColony}
          t={t}
        />
      )}

      {/* 16. DELETE SERVER */}
      {isOwnerOrAdmin && (section === 'delete-server' || section === 'delete') && (
        <DeleteColonyTab
          activeColony={activeColony}
          onDeleteHub={onDeleteHub}
          onClose={onClose}
          onNavigateSection={onNavigateSection}
          t={t}
        />
      )}
    </>
  );
}
