import { FamilyActivitySection } from '@/features/user-settings/presentation/components/tabs/family-center/family-activity-section';
import { FamilyControlsPanel } from '@/features/user-settings/presentation/components/tabs/family-center/family-controls-panel';
import { FamilyCenterHeader } from '@/features/user-settings/presentation/components/tabs/family-center/family-center-header';
import { FamilySettingsPanel } from '@/features/user-settings/presentation/components/tabs/family-center/family-settings-panel';
import { FamilyConnectDialog } from '@/features/user-settings/presentation/components/tabs/family-center/family-connect-dialog';
import { FamilyDigestPreviewDialog } from '@/features/user-settings/presentation/components/tabs/family-center/family-digest-preview-dialog';
import { FamilyCenterFamilyTab } from '@/features/user-settings/presentation/components/tabs/family-center-family-tab';
import { FamilyLearnMoreDialog } from '@/features/user-settings/presentation/components/tabs/family-learn-more-dialog';
import { FamilyQrDialog } from '@/features/user-settings/presentation/components/tabs/family-qr-dialog';
import { FamilySafetyDialogs } from '@/features/user-settings/presentation/components/tabs/family-safety-dialogs';
import { useFamilyCenterState } from '@/features/user-settings/presentation/components/tabs/family-center/use-family-center-state';
import { useFamilyCenterActions } from '@/features/user-settings/presentation/components/tabs/family-center/use-family-center-actions';

export interface FamilyCenterTabProps {
  onBack?: () => void;
}

export function FamilyCenterTab({ onBack }: FamilyCenterTabProps) {
  const state = useFamilyCenterState();
  const {
    activeSubTab,
    setActiveSubTab,
    showOnboardingGuide,
    setShowOnboardingGuide,
    teens,
    guardians,
    pendingIncoming,
    pendingOutgoing,
    myInviteCode,
    qrCodeDataUrl,
    lastDigestSentAt,
    selectedActivityMemberId,
    setSelectedActivityMemberId,
    selectedControlTeenId,
    setSelectedControlTeenId,
    activityDays,
    setActivityDays,
    activityData,
    isLoadingActivity,
    enableFamilyTab,
    receiveSummaryEmails,
    showQrModal,
    setShowQrModal,
    showConnectModal,
    setShowConnectModal,
    connectRole,
    setConnectRole,
    connectInput,
    setConnectInput,
    isConnecting,
    isCopiedCode,
    setIsCopiedCode,
    isRegeneratingCode,
    setIsRegeneratingCode,
    confirmDisconnectTarget,
    setConfirmDisconnectTarget,
    showLearnMoreDialog,
    setShowLearnMoreDialog,
    showReportModal,
    setShowReportModal,
    reportCategory,
    setReportCategory,
    reportTarget,
    setReportTarget,
    reportReason,
    setReportReason,
    reportShareWithGuardian,
    setReportShareWithGuardian,
    isSubmittingReport,
    digestPreview,
    setDigestPreview,
    isSendingDigest,
    applyFamilyResponse,
    loadActivity,
  } = state;
  const {
    handleToggleFamilyTab,
    handleToggleEmails,
    handleConnectSubmit,
    handleRespondRequest,
    handleConfirmDisconnect,
    handleSaveControls,
    handleSubmitSafetyReport,
    handleSendWeeklyDigest,
  } = useFamilyCenterActions(state);

  const hasActiveFamily = teens.length > 0 || guardians.length > 0;

  return (
    <div className="space-y-6 w-full text-foreground">
      <FamilyCenterHeader
        onBack={onBack}
        enableFamilyTab={enableFamilyTab}
        activeSubTab={activeSubTab}
        setActiveSubTab={setActiveSubTab}
        setShowOnboardingGuide={setShowOnboardingGuide}
        pendingIncoming={pendingIncoming}
        teens={teens}
      />

      <FamilyActivitySection
        activeSubTab={activeSubTab}
        hasActiveFamily={hasActiveFamily}
        showOnboardingGuide={showOnboardingGuide}
        setShowOnboardingGuide={setShowOnboardingGuide}
        setShowLearnMoreDialog={setShowLearnMoreDialog}
        setShowReportModal={setShowReportModal}
        setActiveSubTab={setActiveSubTab}
        teens={teens}
        guardians={guardians}
        selectedActivityMemberId={selectedActivityMemberId}
        setSelectedActivityMemberId={setSelectedActivityMemberId}
        activityData={activityData}
        isLoadingActivity={isLoadingActivity}
        activityDays={activityDays}
        setActivityDays={setActivityDays}
        loadActivity={loadActivity}
        setSelectedControlTeenId={setSelectedControlTeenId}
      />

      <FamilyCenterFamilyTab
        activeSubTab={activeSubTab}
        setActiveSubTab={setActiveSubTab}
        guardians={guardians}
        teens={teens}
        pendingIncoming={pendingIncoming}
        pendingOutgoing={pendingOutgoing}
        handleRespondRequest={handleRespondRequest}
        setConfirmDisconnectTarget={setConfirmDisconnectTarget}
        setConnectRole={setConnectRole}
        setSelectedActivityMemberId={setSelectedActivityMemberId}
        setSelectedControlTeenId={setSelectedControlTeenId}
        setShowConnectModal={setShowConnectModal}
        setShowQrModal={setShowQrModal}
      />

      {activeSubTab === 'controls' && (
        <FamilyControlsPanel
          teens={teens}
          selectedTeenId={selectedControlTeenId}
          onSelectTeenId={setSelectedControlTeenId}
          onSaveControls={handleSaveControls}
        />
      )}

      {activeSubTab === 'settings' && (
        <FamilySettingsPanel
          enableFamilyTab={enableFamilyTab}
          handleToggleFamilyTab={handleToggleFamilyTab}
          receiveSummaryEmails={receiveSummaryEmails}
          handleToggleEmails={handleToggleEmails}
          lastDigestSentAt={lastDigestSentAt}
          isSendingDigest={isSendingDigest}
          handleSendWeeklyDigest={handleSendWeeklyDigest}
        />
      )}

      <FamilyQrDialog
        showQrModal={showQrModal}
        setShowQrModal={setShowQrModal}
        qrCodeDataUrl={qrCodeDataUrl}
        myInviteCode={myInviteCode}
        isCopiedCode={isCopiedCode}
        setIsCopiedCode={setIsCopiedCode}
        isRegeneratingCode={isRegeneratingCode}
        setIsRegeneratingCode={setIsRegeneratingCode}
        applyFamilyResponse={applyFamilyResponse}
      />

      <FamilyConnectDialog
        showConnectModal={showConnectModal}
        setShowConnectModal={setShowConnectModal}
        handleConnectSubmit={handleConnectSubmit}
        isConnecting={isConnecting}
        connectRole={connectRole}
        setConnectRole={setConnectRole}
        connectInput={connectInput}
        setConnectInput={setConnectInput}
      />

      <FamilySafetyDialogs
        confirmDisconnectTarget={confirmDisconnectTarget}
        setConfirmDisconnectTarget={setConfirmDisconnectTarget}
        handleConfirmDisconnect={handleConfirmDisconnect}
        showReportModal={showReportModal}
        setShowReportModal={setShowReportModal}
        handleSubmitSafetyReport={handleSubmitSafetyReport}
        isSubmittingReport={isSubmittingReport}
        reportCategory={reportCategory}
        setReportCategory={setReportCategory}
        reportTarget={reportTarget}
        setReportTarget={setReportTarget}
        reportReason={reportReason}
        setReportReason={setReportReason}
        reportShareWithGuardian={reportShareWithGuardian}
        setReportShareWithGuardian={setReportShareWithGuardian}
      />

      <FamilyLearnMoreDialog
        open={showLearnMoreDialog}
        onOpenChange={setShowLearnMoreDialog}
      />

      <FamilyDigestPreviewDialog
        digestPreview={digestPreview}
        setDigestPreview={setDigestPreview}
      />

    </div>
  );
}
