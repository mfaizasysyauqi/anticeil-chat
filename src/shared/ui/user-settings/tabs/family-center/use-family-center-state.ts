import { useState, useEffect, useCallback } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useSocket } from '@/core/providers/socket-provider';
import QRCode from 'qrcode';
import {
  securityApi,
  type FamilyActivitySummary,
  type FamilyConnection,
  type FamilyPendingRequest,
  type FamilyWeeklyDigestResponse,
} from '@/shared/api/user-settings/security-api';

const STORAGE_KEY_FAMILY_ENABLED = 'anticeil_family_tab_enabled';
const STORAGE_KEY_FAMILY_EMAILS = 'anticeil_family_emails_enabled';

export function useFamilyCenterState() {
  const [activeSubTab, setActiveSubTab] = useState<'activity' | 'family' | 'controls' | 'settings'>('activity');
  const [showOnboardingGuide, setShowOnboardingGuide] = useState(false);

  const socket = useSocket();

  const [teens, setTeens] = useState<FamilyConnection[]>([]);
  const [guardians, setGuardians] = useState<FamilyConnection[]>([]);
  const [pendingIncoming, setPendingIncoming] = useState<FamilyPendingRequest[]>([]);
  const [pendingOutgoing, setPendingOutgoing] = useState<FamilyPendingRequest[]>([]);
  const [myInviteCode, setMyInviteCode] = useState('');
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState('');
  const [lastDigestSentAt, setLastDigestSentAt] = useState<string | null>(null);

  const [selectedActivityMemberId, setSelectedActivityMemberId] = useState<string>('me');
  const [selectedControlTeenId, setSelectedControlTeenId] = useState<string>('');
  const [activityDays, setActivityDays] = useState<number>(7);
  const [activityData, setActivityData] = useState<FamilyActivitySummary | null>(null);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);

  const [enableFamilyTab, setEnableFamilyTab] = useState(
    () => localStorage.getItem(STORAGE_KEY_FAMILY_ENABLED) !== 'false',
  );
  const [receiveSummaryEmails, setReceiveSummaryEmails] = useState(
    () => localStorage.getItem(STORAGE_KEY_FAMILY_EMAILS) !== 'false',
  );

  const [showQrModal, setShowQrModal] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [connectRole, setConnectRole] = useState<'teen' | 'guardian'>('teen');
  const [connectInput, setConnectInput] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [isCopiedCode, setIsCopiedCode] = useState(false);
  const [isRegeneratingCode, setIsRegeneratingCode] = useState(false);
  const [confirmDisconnectTarget, setConfirmDisconnectTarget] = useState<FamilyConnection | null>(null);
  const [showLearnMoreDialog, setShowLearnMoreDialog] = useState(false);

  const [showReportModal, setShowReportModal] = useState(false);
  const [reportCategory, setReportCategory] = useState('harassment');
  const [reportTarget, setReportTarget] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportShareWithGuardian, setReportShareWithGuardian] = useState(true);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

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

  const familyQuery = useQuery({
    queryKey: ['family-center-state'],
    queryFn: () => securityApi.getFamilyState(),
  });

  useEffect(() => {
    if (familyQuery.data) applyFamilyResponse(familyQuery.data);
  }, [familyQuery.data, applyFamilyResponse]);

  const { refetch: refetchFamily } = familyQuery;

  const refreshFamilyState = useCallback(async () => {
    await refetchFamily();
  }, [refetchFamily]);

  const activityMutation = useMutation({
    mutationFn: (params: { memberId: string; days: number }) =>
      securityApi.getFamilyMemberActivity(params.memberId, params.days),
  });

  const loadActivity = useCallback(async (memberId: string, days: number) => {
    setIsLoadingActivity(true);
    try {
      const data = await activityMutation.mutateAsync({ memberId, days });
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

  return {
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
    setLastDigestSentAt,
    selectedActivityMemberId,
    setSelectedActivityMemberId,
    selectedControlTeenId,
    setSelectedControlTeenId,
    activityDays,
    setActivityDays,
    activityData,
    isLoadingActivity,
    enableFamilyTab,
    setEnableFamilyTab,
    receiveSummaryEmails,
    setReceiveSummaryEmails,
    showQrModal,
    setShowQrModal,
    showConnectModal,
    setShowConnectModal,
    connectRole,
    setConnectRole,
    connectInput,
    setConnectInput,
    isConnecting,
    setIsConnecting,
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
    setIsSubmittingReport,
    digestPreview,
    setDigestPreview,
    isSendingDigest,
    setIsSendingDigest,
    applyFamilyResponse,
    loadActivity,
  };
}

export type FamilyCenterState = ReturnType<typeof useFamilyCenterState>;
