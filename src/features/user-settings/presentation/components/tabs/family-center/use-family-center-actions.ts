import type { FormEvent } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  securityApi,
  type FamilySafeguardsConfig,
  type FamilyScreenTimeConfig,
  type FamilySpendingCapConfig,
} from '@/features/user-settings/data/datasources/security-api';
import type { FamilyCenterState } from '@/features/user-settings/presentation/components/tabs/family-center/use-family-center-state';

export function useFamilyCenterActions(state: FamilyCenterState) {
  const { t } = useTranslation();
  const {
    connectInput,
    connectRole,
    applyFamilyResponse,
    setConnectInput,
    setShowConnectModal,
    setIsConnecting,
    setEnableFamilyTab,
    setReceiveSummaryEmails,
    confirmDisconnectTarget,
    setConfirmDisconnectTarget,
    loadActivity,
    selectedActivityMemberId,
    activityDays,
    reportTarget,
    reportReason,
    reportCategory,
    reportShareWithGuardian,
    setIsSubmittingReport,
    setReportTarget,
    setReportReason,
    setShowReportModal,
    setIsSendingDigest,
    setDigestPreview,
    setLastDigestSentAt,
  } = state;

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

  const handleConnectSubmit = async (e: FormEvent) => {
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

  const handleSubmitSafetyReport = async (e: FormEvent) => {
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

  return {
    handleToggleFamilyTab,
    handleToggleEmails,
    handleConnectSubmit,
    handleRespondRequest,
    handleConfirmDisconnect,
    handleSaveControls,
    handleSubmitSafetyReport,
    handleSendWeeklyDigest,
  };
}
