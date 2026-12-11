import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from '@/core/i18n';
import { useSocket } from '@/core/providers/socket-provider';
import { toast } from 'sonner';
import QRCode from 'qrcode';
import {
  securityApi,
  type FamilyActivitySummary,
  type FamilyConnection,
  type FamilyPendingRequest,
  type FamilySafeguardsConfig,
  type FamilyScreenTimeConfig,
  type FamilySpendingCapConfig,
  type FamilyWeeklyDigestResponse,
} from '../../api/security-api';
import { FamilyActivitySection } from './family-center/family-activity-section';
import { FamilyControlsPanel } from './family-center/family-controls-panel';
import { FamilyCenterHeader } from './family-center/family-center-header';
import { FamilySettingsPanel } from './family-center/family-settings-panel';
import { FamilyConnectDialog } from './family-center/family-connect-dialog';
import { FamilyDigestPreviewDialog } from './family-center/family-digest-preview-dialog';
import { FamilyCenterFamilyTab } from './family-center-family-tab';
import { FamilyLearnMoreDialog } from './family-learn-more-dialog';
import { FamilyQrDialog } from './family-qr-dialog';
import { FamilySafetyDialogs } from './family-safety-dialogs';

export interface FamilyCenterTabProps {
  onBack?: () => void;
}

const STORAGE_KEY_FAMILY_ENABLED = 'anticeil_family_tab_enabled';
const STORAGE_KEY_FAMILY_EMAILS = 'anticeil_family_emails_enabled';

export function FamilyCenterTab({ onBack }: FamilyCenterTabProps) {
  const { t } = useTranslation();
  const [activeSubTab, setActiveSubTab] = useState<'activity' | 'family' | 'controls' | 'settings'>('activity');
  const [showOnboardingGuide, setShowOnboardingGuide] = useState(false);

  const socket = useSocket();

  // Fullstack Family State
  const [teens, setTeens] = useState<FamilyConnection[]>([]);
  const [guardians, setGuardians] = useState<FamilyConnection[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<FamilyPendingRequest[]>([]);
  const [pendingOutgoing, setPendingOutgoing] = useState<FamilyPendingRequest[]>([]);
  const [myInviteCode, setMyInviteCode] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [lastDigestSentAt, setLastDigestSentAt] = useState<string | null>(null);

  // Activity state
  const [selectedActivityMemberId, setSelectedActivityMemberId] = useState<string>('me');
  const [selectedControlTeenId, setSelectedControlTeenId] = useState<string>('');
  const [activityDays, setActivityDays] = useState<number>(7);
  const [activityData, setActivityData] = useState<FamilyActivitySummary | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);

  // Settings state
  const [enableFamilyTab, setEnableFamilyTab] = useState(
    () => localStorage.getItem(STORAGE_KEY_FAMILY_ENABLED) !== 'false',
  );
  const [receiveSummaryEmails, setReceiveSummaryEmails] = useState(
    () => localStorage.getItem(STORAGE_KEY_FAMILY_EMAILS) !== 'false',
  );

  // Dialogs
  const [showQrModal, setShowQrModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectRole, setConnectRole] = useState<'teen' | 'guardian'>('teen');
  const [connectInput, setConnectInput] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isCopiedCode, setIsCopiedCode] = useState(false);
  const [isRegeneratingCode, setIsRegeneratingCode] = useState(false);
  const [confirmDisconnectTarget, setConfirmDisconnectTarget] = useState<FamilyConnection | null>(null);
  const [showLearnMoreDialog, setShowLearnMoreDialog] = useState(false);

  // Safety Report modal (Teen -> Guardian)
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCategory, setReportCategory] = useState('harassment');
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportShareWithGuardian, setReportShareWithGuardian] = useState(true);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Weekly Digest preview modal
  const [digestPreview, setDigestPreview] = useState<FamilyWeeklyDigestResponse | null>(null);
  const [isSendingDigest, setIsSendingDigest] = useState(false);

  const applyFamilyResponse = useCallback((res: Awaited<ReturnType<typeof securityApi.getFamilyState>>) => {
    const nextTeens = res.teens || [];
    const nextGuardians = res.guardians || [];
    setTeens(nextTeens);
    setGuardians(nextGuardians);
    setPendingIncoming(res.pendingIncoming || []);
    setPendingOutgoing(res.pendingOutgoing || []);
    setEnableFamilyTab(res.familyTabEnabled);
    setReceiveSummaryEmails(res.familyEmailsEnabled);
    if (res.myInviteCode) setMyInviteCode(res.myInviteCode);
    setLastDigestSentAt(res.lastDigestSentAt || null);

    setSelectedActivityMemberId((prev) => {
      if (prev && prev !== 'me' && nextTeens.some((item) => (item.targetUserId || item.id) === prev)) {
        return prev;
      }
      if (nextTeens.length > 0) return nextTeens[0].targetUserId || nextTeens[0].id;
      return 'me';
    });
    setSelectedControlTeenId((prev) => {
      if (prev && nextTeens.some((item) => (item.targetUserId || item.id) === prev)) return prev;
      return nextTeens[0]?.targetUserId || nextTeens[0]?.id || '';
    });
  }, []);

  const refreshFamilyState = useCallback(async () => {
    const res = await securityApi.getFamilyState();
    applyFamilyResponse(res);
  }, [applyFamilyResponse]);

  const loadActivity = useCallback(async (memberId: string, days: number) => {
    setIsLoadingActivity(true);
    try {
      const data = await securityApi.getFamilyMemberActivity(memberId, days);
      setActivityData(data);
    } catch {
      setActivityData(null);
    } finally {
      setIsLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    void refreshFamilyState();
    try {
      const pendingQrCode = sessionStorage.getItem('anticeil_pending_family_code');
      if (pendingQrCode) {
        sessionStorage.removeItem('anticeil_pending_family_code');
        setConnectRole('guardian');
        setConnectInput(pendingQrCode);
        setActiveSubTab('family');
        setShowConnectModal(true);
      }
    } catch {}
  }, [refreshFamilyState]);

  useEffect(() => {
    const onUpdated = () => void refreshFamilyState();
    window.addEventListener('anticeil_family_updated', onUpdated);
    if (socket) {
      socket.on('FAMILY_CENTER_UPDATED', onUpdated);
    }
    return () => {
      window.removeEventListener('anticeil_family_updated', onUpdated);
      if (socket) socket.off('FAMILY_CENTER_UPDATED', onUpdated);
    };
  }, [socket, refreshFamilyState]);

  useEffect(() => {
    if (teens.length > 0 || guardians.length > 0) {
      void loadActivity(selectedActivityMemberId || 'me', activityDays);
    }
  }, [teens.length, guardians.length, selectedActivityMemberId, activityDays, loadActivity]);

  useEffect(() => {
    if (!myInviteCode) {
      setQrCodeDataUrl('');
      return;
    }
    const qrPayload = `${window.location.origin}/ai?family_code=${encodeURIComponent(myInviteCode)}`;
    QRCode.toDataURL(qrPayload, { width: 180, margin: 1.5, errorCorrectionLevel: 'M' })
      .then(setQrCodeDataUrl)
      .catch(() => setQrCodeDataUrl(''));
  }, [myInviteCode]);

  const handleToggleFamilyTab = async (val: boolean) => {
    setEnableFamilyTab(val);
    try {
      await securityApi.updateFamilySettings({ familyTabEnabled: val });
      toast.success(val ? t('Family Center diaktifkan') : t('Family Center dinonaktifkan'));
    } catch {
      toast.error(t('Gagal memperbarui pengaturan Family Center.'));
    }
  };

  const handleToggleEmails = async (val: boolean) => {
    setReceiveSummaryEmails(val);
    try {
      await securityApi.updateFamilySettings({ familyEmailsEnabled: val });
      toast.success(
        val ? t('Email ringkasan aktivitas diaktifkan') : t('Email ringkasan aktivitas dinonaktifkan'),
      );
    } catch {
      toast.error(t('Gagal memperbarui preferensi email.'));
    }
  };

  const handleConnectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = connectInput.trim();
    if (!clean) return;
    setIsConnecting(true);
    try {
      const isCode = /^ATC-/i.test(clean);
      const res = await securityApi.connectFamilyMember({
        ...(isCode ? { inviteCode: clean.toUpperCase() } : { username: clean }),
        role: connectRole,
      });
      applyFamilyResponse(res);
      setConnectInput('');
      setShowConnectModal(false);
      toast.success(
        res.autoAccepted
          ? t('Koneksi Family Center aktif!')
          : t('Permintaan koneksi dikirim ke {{name}}. Menunggu persetujuan mereka.', { name: clean }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghubungkan akun keluarga.'));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleRespondRequest = async (linkId: string, action: 'accept' | 'decline' | 'cancel') => {
    try {
      const res = await securityApi.respondFamilyRequest(linkId, action);
      applyFamilyResponse(res);
      toast.success(
        action === 'accept'
          ? t('Koneksi Family Center disetujui dan aktif!')
          : action === 'decline'
          ? t('Permintaan koneksi ditolak.')
          : t('Permintaan koneksi dibatalkan.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses permintaan keluarga.'));
    }
  };

  const handleConfirmDisconnect = async () => {
    if (!confirmDisconnectTarget) return;
    try {
      const res = await securityApi.disconnectFamilyMember(confirmDisconnectTarget.id);
      applyFamilyResponse(res);
      setConfirmDisconnectTarget(null);
      toast.success(t('Koneksi keluarga berhasil diputuskan'));
    } catch {
      toast.error(t('Gagal memutuskan koneksi keluarga.'));
    }
  };

  const handleSaveControls = async (
    teenId: string,
    payload: {
      screenTime: FamilyScreenTimeConfig;
      spendingCap: FamilySpendingCapConfig;
      safeguards: FamilySafeguardsConfig;
    },
  ) => {
    try {
      const res = await securityApi.updateTeenControls(teenId, payload);
      applyFamilyResponse(res);
      void loadActivity(selectedActivityMemberId, activityDays);
      toast.success(t('Kontrol & pengamanan Wali berhasil disimpan!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan kontrol Wali.'));
    }
  };

  const handleSubmitSafetyReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget.trim() || !reportReason.trim()) return;
    setIsSubmittingReport(true);
    try {
      await securityApi.createSharedSafetyReport({
        category: reportCategory,
        targetSummary: reportTarget.trim(),
        reason: reportReason.trim(),
        shareWithGuardian: reportShareWithGuardian,
      });
      setReportTarget('');
      setReportReason('');
      setShowReportModal(false);
      void loadActivity(selectedActivityMemberId, activityDays);
      toast.success(
        reportShareWithGuardian
          ? t('Laporan dikirim dan dibagikan ke Wali Family Center.')
          : t('Laporan keamanan berhasil dikirim.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim laporan keamanan.'));
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleSendWeeklyDigest = async () => {
    setIsSendingDigest(true);
    try {
      const res = await securityApi.sendWeeklyFamilyDigest();
      setDigestPreview(res);
      setLastDigestSentAt(res.sentAt);
      toast.success(t('Ringkasan aktivitas mingguan dibuat!'));
    } catch {
      toast.error(t('Gagal membuat ringkasan aktivitas mingguan.'));
    } finally {
      setIsSendingDigest(false);
    }
  };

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

      {/* ── TAB 1: ACTIVITY ── */}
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
      {/* ── TAB 3: GUARDIAN CONTROLS ── */}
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
