import type { FamilyActivitySummary, FamilyConnection } from '@/features/user-settings/data/datasources/security-api';
import { FamilyActivityDashboard } from '@/features/user-settings/presentation/components/tabs/family-center/family-activity-dashboard';
import { FamilyOnboardingView } from '@/features/user-settings/presentation/components/tabs/family-center/family-onboarding-view';

type FamilySubTab = 'activity' | 'family' | 'controls' | 'settings';

interface FamilyActivitySectionProps {
  activeSubTab: FamilySubTab;
  hasActiveFamily: boolean;
  showOnboardingGuide: boolean;
  setShowOnboardingGuide: (val: boolean) => void;
  setShowLearnMoreDialog: (val: boolean) => void;
  setShowReportModal: (val: boolean) => void;
  setActiveSubTab: (tab: FamilySubTab) => void;
  teens: FamilyConnection[];
  guardians: FamilyConnection[];
  selectedActivityMemberId: string;
  setSelectedActivityMemberId: (id: string) => void;
  activityData: FamilyActivitySummary | null;
  isLoadingActivity: boolean;
  activityDays: number;
  setActivityDays: (days: number) => void;
  loadActivity: (memberId: string, days: number) => Promise<void>;
  setSelectedControlTeenId: (id: string) => void;
}

export function FamilyActivitySection({
  activeSubTab,
  hasActiveFamily,
  showOnboardingGuide,
  setShowOnboardingGuide,
  setShowLearnMoreDialog,
  setShowReportModal,
  setActiveSubTab,
  teens,
  guardians,
  selectedActivityMemberId,
  setSelectedActivityMemberId,
  activityData,
  isLoadingActivity,
  activityDays,
  setActivityDays,
  loadActivity,
  setSelectedControlTeenId,
}: FamilyActivitySectionProps) {
  return (
    activeSubTab === 'activity' && (
        <>
          {hasActiveFamily && !showOnboardingGuide ? (
            <FamilyActivityDashboard
              teens={teens}
              guardians={guardians}
              selectedMemberId={selectedActivityMemberId}
              onSelectMemberId={setSelectedActivityMemberId}
              activity={activityData}
              isLoading={isLoadingActivity}
              days={activityDays}
              onChangeDays={setActivityDays}
              onRefresh={() => void loadActivity(selectedActivityMemberId, activityDays)}
              onOpenControls={(teenId) => {
                setSelectedControlTeenId(teenId);
                setActiveSubTab('controls');
              }}
              onOpenReportModal={() => setShowReportModal(true)}
              onShowGuide={() => setShowOnboardingGuide(true)}
            />
          ) : (
        <FamilyOnboardingView
          hasActiveFamily={hasActiveFamily}
          showOnboardingGuide={showOnboardingGuide}
          setShowOnboardingGuide={setShowOnboardingGuide}
          setShowLearnMoreDialog={setShowLearnMoreDialog}
          setShowReportModal={setShowReportModal}
          setActiveSubTab={setActiveSubTab}
        />
          )}
        </>
      )
  );
}
