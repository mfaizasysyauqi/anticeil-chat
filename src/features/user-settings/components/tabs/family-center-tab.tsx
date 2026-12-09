import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  Shield,
  Eye,
  QrCode,
  UserPlus,
  Server,
  MessageSquare,
  Phone,
  CreditCard,
  Gift,
  Flag,
  Clock,
  Coins,
  Settings,
  Plus,
  Copy,
  Check,
  RefreshCw,
  Mail,
  CheckCircle2,
  X,
  Sliders,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { MediumDialog } from '@/components/ui/medium-dialog';
import { SmallDialog } from '@/components/ui/small-dialog';
import { cn, formatUsername } from '@/lib/utils';
import { useTranslation } from '@/core/i18n';
import { useSocket } from '@/providers/socket-provider';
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
import { FamilyActivityDashboard } from './family-center/family-activity-dashboard';
import { FamilyControlsPanel } from './family-center/family-controls-panel';

export interface FamilyCenterTabProps {
  onBack?: () => void;
}

const STORAGE_KEY_FAMILY_ENABLED = 'anticeil_family_tab_enabled';
const STORAGE_KEY_FAMILY_EMAILS = 'anticeil_family_emails_enabled';

export function FamilyCenterTab({ onBack }: FamilyCenterTabProps) {
  const { t, locale } = useTranslation();
  const socket = useSocket();
  const [activeSubTab, setActiveSubTab] = useState<'activity' | 'family' | 'controls' | 'settings'>('activity');
  const [showOnboardingGuide, setShowOnboardingGuide] = useState(false);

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
      {/* Breadcrumb */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 hover:text-foreground transition-colors cursor-pointer group"
            title={t('Kembali ke Akun')}
          >
            <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-0.5 transition-transform" />
            <span>{t('Account')}</span>
          </button>
          <span className="text-muted-foreground/40">/</span>
          <span className="text-foreground font-bold">{t('Family Center')}</span>
        </div>

        {!enableFamilyTab && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-warning/15 text-warning-text font-semibold">
            {t('Tab Family Center dinonaktifkan')}
          </span>
        )}
      </div>

      {/* Subtabs */}
      <div className="flex items-center border-b border-border/60 gap-6 sm:gap-8 text-xs font-bold overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setActiveSubTab('activity');
            setShowOnboardingGuide(false);
          }}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap',
            activeSubTab === 'activity'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          {t('Activity')}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('family')}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap flex items-center gap-1.5',
            activeSubTab === 'family'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          <span>{t('My Family')}</span>
          {pendingIncoming.length > 0 && (
            <span className="px-1.5 py-0.2 text-[10px] rounded-full bg-destructive-solid text-destructive-foreground font-bold">
              {pendingIncoming.length}
            </span>
          )}
        </button>

        {teens.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveSubTab('controls')}
            className={cn(
              'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap flex items-center gap-1.5',
              activeSubTab === 'controls'
                ? 'text-primary border-b-2 border-primary font-bold'
                : 'text-muted-foreground hover:text-foreground font-semibold',
            )}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>{t('Kontrol Wali')}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSubTab('settings')}
          className={cn(
            'pb-2.5 transition-colors relative cursor-pointer whitespace-nowrap',
            activeSubTab === 'settings'
              ? 'text-primary border-b-2 border-primary font-bold'
              : 'text-muted-foreground hover:text-foreground font-semibold',
          )}
        >
          {t('Settings')}
        </button>
      </div>

      {/* ── TAB 1: ACTIVITY ── */}
      {activeSubTab === 'activity' && (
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
            <div className="space-y-6 animate-in fade-in-50 duration-200">
              {hasActiveFamily && showOnboardingGuide && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs">
                  <span className="font-semibold text-foreground">
                    {t('Anda sedang melihat panduan privasi & kapabilitas Family Center.')}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="teal"
                    onClick={() => setShowOnboardingGuide(false)}
                    className="h-7 px-3 text-xs font-bold cursor-pointer"
                  >
                    {t('Kembali ke Ringkasan Aktivitas')}
                  </Button>
                </div>
              )}

              {/* Hero Onboarding Card */}
              <div className="p-6 rounded-2xl border border-border/80 bg-card flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xs">
                <div className="space-y-3 max-w-md z-10">
                  <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                    {t('Stay informed about how your teen is using Anticeil.')}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t(
                      'We built Family Center to provide you with more context on how your teen uses Anticeil so you can work together on building positive online behaviors.',
                    )}{' '}
                    <button
                      type="button"
                      onClick={() => setShowLearnMoreDialog(true)}
                      className="text-primary hover:underline cursor-pointer inline font-semibold"
                    >
                      {t('Learn more')}
                    </button>
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={() => setActiveSubTab('family')}
                      className="font-bold text-xs h-8 px-4 cursor-pointer shadow-xs"
                    >
                      {t('Get Started')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowReportModal(true)}
                      className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{t('Laporkan & Bagikan')}</span>
                    </Button>
                  </div>
                </div>

                <div className="relative shrink-0 flex items-center justify-center p-3">
                  <div className="size-28 rounded-2xl bg-gradient-to-br from-accent-indigo/20 via-primary/20 to-accent-teal/20 border border-primary/30 flex items-center justify-center text-4xl shadow-md relative">
                    🧙‍♂️
                    <span className="absolute -bottom-2 -right-2 text-2xl drop-shadow-md">📖</span>
                    <span className="absolute -top-2 -left-2 text-xl drop-shadow-md">✨</span>
                  </div>
                </div>
              </div>

              {/* 3 Core Principle Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Shield className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Messages stay private')}</h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t('You can see who your teen is talking to, while still respecting their privacy.')}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Eye className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Transparent sharing')}</h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t("You and your teen see the exact same information, so you're on the same page.")}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Easily connect')}</h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t('Setup is as simple as using your phone to scan the QR code your teen shows you.')}
                  </p>
                </div>
              </div>

              {/* What connected guardians can see */}
              <div className="space-y-3 pt-2">
                <div>
                  <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                    {t('What connected guardians can see')}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                    {t(
                      "Our goal is to help you stay informed about your teen's Anticeil activity so you can have meaningful conversations and support them as they navigate digital spaces. We provide insights into how your teen uses Anticeil, and your teen sees the same information, to encourage open dialogue. We allow you to see:",
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {[
                    { icon: UserPlus, title: t('New friends'), desc: t('New friends that your teen added or accepted') },
                    { icon: Server, title: t('Colonies joined or participated in'), desc: t('Includes colonies your teen has recently created, joined, sent messages in, or participated in a voice and video call') },
                    { icon: MessageSquare, title: t('Users messaged or called'), desc: t('This includes direct messages and group chats') },
                    { icon: Phone, title: t('Total time spent in voice or video'), desc: t('Minutes spent in calls across direct messages, group chats, and colonies') },
                    { icon: CreditCard, title: t('Total purchases'), desc: t('All purchases your teen made including Shop and subscriptions') },
                    { icon: Gift, title: t('Gifts received'), desc: t('All gifts your teen received in the last week, including who sent them and how much they spent') },
                    { icon: Flag, title: t('Reports shared by your teen'), desc: t("If they choose to share a report they filed, you'll be notified via email") },
                  ].map((row, idx) => (
                    <div key={idx} className="p-3.5 flex items-start gap-3">
                      <row.icon className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-foreground">{row.title}</div>
                        <div className="text-[11px] text-muted-foreground">{row.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* What guardians can manage */}
              <div className="space-y-3 pt-2">
                <div>
                  <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                    {t('What guardians can manage')}
                  </h3>
                  <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                    {t('Guardians can set up safeguards to give their teens the best experience on Anticeil while being safe.')}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {[
                    { icon: Clock, title: t('Screen Time Limits'), desc: t("Give your teen a break by choosing the hours and days when Anticeil won't be accessible.") },
                    { icon: Coins, title: t('Spending cap'), desc: t("Set a monthly budget for your teen's Anticeil purchases, including shop items, gifting, and more. Does not include subscriptions.") },
                    { icon: Settings, title: t('Teen Account Settings'), desc: t("You can manage certain settings for your teen's account that they can't edit on their own.") },
                  ].map((row, idx) => (
                    <div key={idx} className="p-3.5 flex items-start gap-3">
                      <row.icon className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-foreground">{row.title}</div>
                        <div className="text-[11px] text-muted-foreground">{row.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* What guardians will not see */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  {t('What guardians will not see')}
                </h3>
                <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-start gap-3.5 shadow-xs">
                  <div className="size-6 rounded-full bg-destructive/20 text-destructive-text flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                    ✕
                  </div>
                  <div>
                    <div className="text-xs font-bold text-destructive-text">{t('What your teen writes or says')}</div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {t("You will not see the contents of your teens' messages or calls.")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── TAB 2: MY FAMILY ── */}
      {activeSubTab === 'family' && (
        <div className="space-y-6 animate-in fade-in-50 duration-200">
          {/* Pending Mutual Consent Requests */}
          {(pendingIncoming.length > 0 || pendingOutgoing.length > 0) && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                {t('Permintaan Koneksi Menunggu Persetujuan')}
              </h3>
              <div className="rounded-xl border border-primary/30 bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                {pendingIncoming.map((req) => (
                  <div key={req.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-foreground">{req.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {req.requestedRole === 'guardian'
                          ? t('Ingin terhubung sebagai Wali Family Center akun Anda.')
                          : t('Mengundang Anda terhubung sebagai akun Remaja mereka.')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="teal"
                        onClick={() => void handleRespondRequest(req.id, 'accept')}
                        className="h-7 px-3 text-xs font-bold cursor-pointer gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t('Terima')}</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRespondRequest(req.id, 'decline')}
                        className="h-7 px-3 text-xs font-semibold text-destructive cursor-pointer gap-1"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t('Tolak')}</span>
                      </Button>
                    </div>
                  </div>
                ))}

                {pendingOutgoing.map((req) => (
                  <div key={req.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-xs font-bold text-foreground">{req.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {t('Menunggu persetujuan dari {{name}}...', { name: req.name })}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void handleRespondRequest(req.id, 'cancel')}
                      className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                    >
                      {t('Batalkan')}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Setup Card */}
          <div className="p-6 rounded-2xl border border-border/80 bg-card flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xs">
            <div className="space-y-3 max-w-md z-10">
              <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                {t('Download the Anticeil app to connect with your teens!')}
              </h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t(
                  "In order to connect with your teen, you'll need to download the Anticeil app on your phone. You can then complete setup by going to Family Center in user settings. After connecting, you will see high-level information about your teen's activity on Anticeil.",
                )}
              </p>

              <div className="space-y-3 pt-1">
                {[
                  {
                    n: 1,
                    title: t('Ask your teen for their QR code'),
                    desc: t('Your teen can find this by going to Family Center in user settings and clicking My Family.'),
                  },
                  {
                    n: 2,
                    title: t('Scan the QR code with your Anticeil app'),
                    desc: t('This will send a connection request to your teen, like magic!'),
                  },
                  {
                    n: 3,
                    title: t('Have your teen accept the connection request'),
                    desc: t("Once they give consent for you to view their activity data, you're good to go."),
                  },
                ].map((step) => (
                  <div key={step.n} className="flex items-start gap-3">
                    <span className="size-5 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {step.n}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-foreground">{step.title}</div>
                      <div className="text-[11px] text-muted-foreground">{step.desc}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-3">
                <Button
                  size="sm"
                  variant="teal"
                  onClick={() => setShowQrModal(true)}
                  className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5 shadow-xs"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>{t('Tampilkan QR Code Pairing')}</span>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setConnectRole('teen');
                    setShowConnectModal(true);
                  }}
                  className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Hubungkan Keluarga')}</span>
                </Button>
              </div>
            </div>

            <div className="relative shrink-0 flex items-center justify-center p-3">
              <div className="size-28 rounded-2xl bg-gradient-to-br from-accent-purple/20 via-primary/20 to-accent-pink/20 border border-primary/30 flex items-center justify-center text-4xl shadow-md relative">
                🧙‍♂️
                <span className="absolute -top-2 -right-2 text-2xl drop-shadow-md">☕</span>
                <span className="absolute -bottom-2 -left-2 text-xl drop-shadow-md">🔑</span>
              </div>
            </div>
          </div>

          {/* Connected Teens (Guardian Role) */}
          <div className="space-y-3 pt-2">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              {t('CONNECTED TEENS')} — {teens.length} {t('OF 8')}
            </h3>

            {teens.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground bg-card border border-border/70 rounded-xl">
                {t('Belum ada akun remaja yang terhubung sebagai anak pengawasan Anda.')}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                {teens.map((teen) => {
                  const targetId = teen.targetUserId || teen.id;
                  return (
                    <div key={teen.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="size-9 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary overflow-hidden shrink-0">
                          {teen.avatarUrl ? (
                            <img src={teen.avatarUrl} alt={teen.name} className="w-full h-full object-cover" />
                          ) : (
                            <span>{teen.name.replace('@', '').slice(0, 2).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-foreground truncate">{teen.name}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {t('Terhubung sejak {{date}}', { date: teen.pairedAt })}
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {teen.screenTime?.enabled && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                                {t('Waktu Layar')} ({teen.screenTime.dailyLimitMinutes}{t('m')})
                              </span>
                            )}
                            {teen.spendingCap?.enabled && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-warning/15 text-warning-text font-semibold">
                                {t('Batas')} Rp {teen.spendingCap.monthlyCapIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                              </span>
                            )}
                            {teen.safeguards?.lockSensitiveFilters && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-success/15 text-success-text font-semibold">
                                {t('Filter Terkunci')}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedActivityMemberId(targetId);
                            setActiveSubTab('activity');
                          }}
                          className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                        >
                          {t('Aktivitas')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedControlTeenId(targetId);
                            setActiveSubTab('controls');
                          }}
                          className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                        >
                          {t('Kontrol')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDisconnectTarget(teen)}
                          className="text-xs h-7 text-destructive hover:bg-destructive/10 cursor-pointer"
                        >
                          {t('Putuskan')}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Connected Guardians (When user is supervised Teen) */}
          {guardians.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {t('WALI / ORANG TUA TERHUBUNG')} — {guardians.length}
              </h3>
              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                {guardians.map((g) => (
                  <div key={g.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-full bg-success/15 border border-success/30 flex items-center justify-center text-xs font-bold text-success-text shrink-0">
                        {g.name.replace('@', '').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-foreground">{g.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {t('Terhubung sebagai Wali sejak {{date}}', { date: g.pairedAt })}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setConfirmDisconnectTarget(g)}
                      className="text-xs h-7 text-destructive hover:bg-destructive/10 cursor-pointer"
                    >
                      {t('Putuskan')}
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: GUARDIAN CONTROLS ── */}
      {activeSubTab === 'controls' && (
        <FamilyControlsPanel
          teens={teens}
          selectedTeenId={selectedControlTeenId}
          onSelectTeenId={setSelectedControlTeenId}
          onSaveControls={handleSaveControls}
        />
      )}

      {/* ── TAB 4: SETTINGS ── */}
      {activeSubTab === 'settings' && (
        <div className="space-y-6 animate-in fade-in-50 duration-200">
          <div>
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('General Settings')}
            </h3>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
              <div className="space-y-0.5 max-w-lg">
                <div className="text-xs font-semibold text-foreground">{t('Enable Family Center tab')}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t(
                    'This will show you the Family Center tab. Here you can pair with your family members to create a safe, yet privacy conscious environment for your family!',
                  )}
                </p>
              </div>
              <Switch checked={enableFamilyTab} onCheckedChange={handleToggleFamilyTab} />
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
              <div className="space-y-0.5 max-w-lg">
                <div className="text-xs font-semibold text-foreground">{t('Receive Activity Summary emails')}</div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {t(
                    "You will receive a weekly email summarizing your teen(s)' recent activity. We recommend keeping this setting on.",
                  )}
                </p>
                {lastDigestSentAt && (
                  <p className="text-[10px] text-muted-foreground/80">
                    {t('Ringkasan terakhir dibuat')}:{' '}
                    {new Date(lastDigestSentAt).toLocaleString('id-ID')}
                  </p>
                )}
              </div>
              <Switch checked={receiveSummaryEmails} onCheckedChange={handleToggleEmails} />
            </div>

            <div className="p-4 rounded-xl border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Ringkasan Aktivitas Mingguan Wali')}</span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t('Lihat pratinjau atau kirim ringkasan 7 hari terakhir dari seluruh akun remaja yang terhubung.')}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isSendingDigest || !receiveSummaryEmails}
                onClick={handleSendWeeklyDigest}
                className="h-8 px-3 text-xs font-semibold cursor-pointer gap-1.5 shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isSendingDigest ? t('Memproses...') : t('Kirim & Pratinjau Ringkasan')}</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── QR CODE PAIRING DIALOG (SmallDialog) ── */}
      <SmallDialog
        open={showQrModal}
        onOpenChange={setShowQrModal}
        variant="default"
        icon={<QrCode className="w-4 h-4 text-primary shrink-0" />}
        title={t('QR Code Pairing Keluarga')}
        description={t('Pindai atau masukkan kode unik ini untuk mengirim permintaan pairing Family Center.')}
        footer={
          <div className="flex items-center justify-between w-full gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isRegeneratingCode}
              onClick={async () => {
                setIsRegeneratingCode(true);
                try {
                  const res = await securityApi.regenerateFamilyInviteCode();
                  applyFamilyResponse(res);
                  toast.success(t('Kode pairing baru berhasil dibuat.'));
                } catch {
                  toast.error(t('Gagal memperbarui kode pairing.'));
                } finally {
                  setIsRegeneratingCode(false);
                }
              }}
              className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isRegeneratingCode && 'animate-spin')} />
              <span>{t('Buat Ulang')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setShowQrModal(false)}
              className="h-8 px-3.5 text-xs font-semibold cursor-pointer"
            >
              {t('Tutup')}
            </Button>
          </div>
        }
      >
        <div className="flex flex-col items-center justify-center py-2 space-y-3 text-center">
          <div className="size-44 bg-qr-bg p-2 rounded-2xl border-2 border-primary/40 shadow-inner flex flex-col items-center justify-center overflow-hidden">
            {qrCodeDataUrl ? (
              <img src={qrCodeDataUrl} alt={t('QR Code Pairing Keluarga')} className="size-full object-contain" />
            ) : (
              <QrCode className="size-24 text-qr-fg/45 stroke-[1.5]" />
            )}
          </div>
          <div className="flex items-center gap-2 text-xs font-mono px-3 py-1.5 rounded-lg bg-muted border border-border">
            <span className="font-bold text-foreground">{myInviteCode || t('Memuat kode...')}</span>
            <button
              type="button"
              disabled={!myInviteCode}
              onClick={() => {
                navigator.clipboard?.writeText(myInviteCode);
                setIsCopiedCode(true);
                toast.success(t('Kode pairing keluarga disalin ke clipboard!'));
                setTimeout(() => setIsCopiedCode(false), 2000);
              }}
              className="text-primary hover:text-primary/80 transition-colors ml-1 cursor-pointer disabled:opacity-40"
            >
              {isCopiedCode ? <Check className="size-3.5 text-success-text" /> : <Copy className="size-3.5" />}
            </button>
          </div>
        </div>
      </SmallDialog>

      {/* ── CONNECT FAMILY DIALOG (MediumDialog) ── */}
      <MediumDialog
        open={showConnectModal}
        onOpenChange={setShowConnectModal}
        icon={<UserPlus className="w-4 h-4 text-primary shrink-0" />}
        title={t('Hubungkan Akun Keluarga')}
        description={t('Masukkan @username, email, atau kode pairing (ATC-...) akun yang ingin dihubungkan.')}
        onSubmit={handleConnectSubmit}
        isLoading={isConnecting}
        confirmLabel={t('Kirim Permintaan')}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/50 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => setConnectRole('teen')}
              className={cn(
                'py-1.5 rounded-md transition-colors cursor-pointer text-center',
                connectRole === 'teen'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('Undang Remaja (Saya Wali)')}
            </button>
            <button
              type="button"
              onClick={() => setConnectRole('guardian')}
              className={cn(
                'py-1.5 rounded-md transition-colors cursor-pointer text-center',
                connectRole === 'guardian'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('Hubungkan Wali (Saya Remaja)')}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {connectRole === 'teen' ? t('Username / Kode Pairing Remaja') : t('Username / Kode Pairing Orang Tua')}
            </label>
            <Input
              value={connectInput}
              onChange={(e) => setConnectInput(e.target.value)}
              placeholder={t('@username atau ATC-XXXXXX')}
              className="h-9 text-xs bg-muted/40 border-border"
              autoFocus
              required
            />
          </div>
        </div>
      </MediumDialog>

      {/* ── DISCONNECT CONFIRMATION DIALOG (SmallDialog) ── */}
      <SmallDialog
        open={Boolean(confirmDisconnectTarget)}
        onOpenChange={(open) => !open && setConfirmDisconnectTarget(null)}
        variant="destructive"
        title={t('Putuskan Koneksi Keluarga')}
        description={t(
          'Apakah Anda yakin ingin memutuskan koneksi Family Center dengan {{name}}? Semua kontrol waktu layar, batas belanja, dan ringkasan aktivitas akan dihentikan.',
          { name: confirmDisconnectTarget?.name || '' },
        )}
        confirmLabel={t('Putuskan')}
        onConfirm={handleConfirmDisconnect}
      />

      {/* ── SAFETY REPORT TO GUARDIAN DIALOG (MediumDialog) ── */}
      <MediumDialog
        open={showReportModal}
        onOpenChange={setShowReportModal}
        icon={<Flag className="w-4 h-4 text-destructive-text shrink-0" />}
        title={t('Buat Laporan Keamanan')}
        description={t('Laporkan perilaku tidak aman dan bagikan ringkasannya kepada Wali di Family Center.')}
        onSubmit={handleSubmitSafetyReport}
        isLoading={isSubmittingReport}
        confirmLabel={t('Kirim Laporan')}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Kategori')}</label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'harassment', label: t('Pelecehan / Perundungan') },
                { id: 'inappropriate_content', label: t('Konten Tidak Pantas') },
                { id: 'scam', label: t('Penipuan / Phishing') },
                { id: 'spam', label: t('Spam') },
                { id: 'other', label: t('Lainnya') },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setReportCategory(c.id)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer',
                    reportCategory === c.id
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/30 border-border text-muted-foreground',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Akun atau Colony Terkait')}</label>
            <Input
              value={reportTarget}
              onChange={(e) => setReportTarget(e.target.value)}
              placeholder={t('mis. @pengguna atau Nama Colony')}
              className="h-9 text-xs bg-muted/40"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Keterangan Singkat')}</label>
            <textarea
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder={t('Jelaskan secara singkat apa yang terjadi...')}
              rows={3}
              className="w-full rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary resize-none"
              required
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs font-medium text-foreground">
              {t('Bagikan ringkasan laporan ke Wali Family Center')}
            </span>
            <Switch checked={reportShareWithGuardian} onCheckedChange={setReportShareWithGuardian} />
          </div>
        </div>
      </MediumDialog>

      {/* ── LEARN MORE PRIVACY DIALOG (SmallDialog) ── */}
      <SmallDialog
        open={showLearnMoreDialog}
        onOpenChange={setShowLearnMoreDialog}
        variant="default"
        icon={<Shield className="w-4 h-4 text-primary shrink-0" />}
        title={t('Tentang Privasi Family Center')}
        description={t(
          'Family Center dirancang agar orang tua dan remaja saling membangun kepercayaan digital secara terbuka.',
        )}
        hideCancel
        confirmLabel={t('Mengerti')}
        onConfirm={() => setShowLearnMoreDialog(false)}
      >
        <ul className="space-y-1.5 text-[11px] text-muted-foreground list-disc pl-4">
          <li>{t('Kedua pihak melihat dasbor ringkasan aktivitas yang 100% sama.')}</li>
          <li>{t('Koneksi hanya aktif setelah penerima menyetujui permintaan secara eksplisit.')}</li>
          <li>{t('Isi pesan chat pribadi, DM, maupun rekaman panggilan tidak pernah ditampilkan.')}</li>
        </ul>
      </SmallDialog>

      {/* ── WEEKLY DIGEST PREVIEW DIALOG (MediumDialog) ── */}
      <MediumDialog
        open={Boolean(digestPreview)}
        onOpenChange={(open) => !open && setDigestPreview(null)}
        icon={<Mail className="w-4 h-4 text-primary shrink-0" />}
        title={digestPreview?.subject || t('Ringkasan Mingguan Family Center')}
        description={
          digestPreview?.emailDispatched
            ? t('Ringkasan berhasil dikirim ke email {{email}}.', { email: digestPreview.recipientEmail || '' })
            : t('Ringkasan berhasil dibuat dan dikirim ke notifikasi akun Anticeil Anda.')
        }
        footer={
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={() => setDigestPreview(null)}
            className="h-8 px-4 text-xs font-semibold cursor-pointer"
          >
            {t('Tutup')}
          </Button>
        }
      >
        {digestPreview && (
          <div className="space-y-2.5 text-xs">
            {digestPreview.summaries.length === 0 ? (
              <div className="py-6 text-center text-muted-foreground">
                {t('Belum ada remaja aktif yang terhubung minggu ini.')}
              </div>
            ) : (
              digestPreview.summaries.map((item) => (
                <div key={item.teen.id} className="p-3 rounded-xl border border-border bg-muted/20 space-y-1.5">
                  <div className="font-bold text-foreground">
                    {item.teen.name} ({formatUsername(item.teen.username)})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] text-muted-foreground">
                    <span>• {item.totals.newFriendsCount} {t('teman baru')}</span>
                    <span>• {item.totals.activeColoniesCount} {t('colony aktif')}</span>
                    <span>• {item.totals.messagedOrCalledCount} {t('kontak DM/call')}</span>
                    <span>• {item.totals.voiceVideoMinutes} {t('menit voice/video')}</span>
                    <span>• Rp {item.totals.totalSpentIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}</span>
                    <span>• {item.totals.sharedReportsCount} {t('laporan dibagikan')}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </MediumDialog>
    </div>
  );
}
