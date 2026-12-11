import { useState } from 'react';
import { toast } from 'sonner';
import type { Colony, ColonyAuditEntry, ColonyModReport, ColonySafetySettings } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { SafetyModals } from '@/features/colony-settings/presentation/components/tabs/safety/safety-modals';
import { SafetySettingsList } from '@/features/colony-settings/presentation/components/tabs/safety/safety-settings-list';
import { SafetySimulatorCard } from '@/features/colony-settings/presentation/components/tabs/safety/safety-simulator-card';
import { SafetyIncidentsCard } from '@/features/colony-settings/presentation/components/tabs/safety/safety-incidents-card';
import { SafetyReportsCard } from '@/features/colony-settings/presentation/components/tabs/safety/safety-reports-card';
import { SafetySetupHeader } from '@/features/colony-settings/presentation/components/tabs/safety/safety-setup-header';
import { useSafetyEffects } from '@/features/colony-settings/presentation/components/tabs/safety/use-safety-effects';

interface SafetySetupTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetySetupTab({
  activeColony,
  onUpdateColony,
  onClose: _onClose,
  t,
}: SafetySetupTabProps) {
  const safety = activeColony.safetySettings || {};

  // 1. Raid Protection & CAPTCHA
  const [raidProtection, setRaidProtection] = useState({
    captchaOnJoin: safety.raidProtection?.captchaOnJoin ?? true,
    raidAlerts: safety.raidProtection?.raidAlerts ?? true,
    autoPauseInvites: safety.raidProtection?.autoPauseInvites ?? false,
  });

  // 2. DM and Spam Protection
  const [dmSpamProtection, setDmSpamProtection] = useState({
    filterExplicitMedia: safety.dmSpamProtection?.filterExplicitMedia ?? true,
    blockKnownSpam: safety.dmSpamProtection?.blockKnownSpam ?? true,
    rateLimitNewMembers: safety.dmSpamProtection?.rateLimitNewMembers ?? true,
    warnUnverifiedLinks: safety.dmSpamProtection?.warnUnverifiedLinks ?? true,
    filterInvites: safety.dmSpamProtection?.filterInvites ?? true,
  });

  // 3. AutoMod
  const [autoMod, setAutoMod] = useState({
    blockFlaggedWords: safety.autoMod?.blockFlaggedWords ?? true,
    blockSevereProfanity: safety.autoMod?.blockSevereProfanity ?? false,
    blockSpamRepeated: safety.autoMod?.blockSpamRepeated ?? false,
    blockEveryoneMentions: safety.autoMod?.blockEveryoneMentions ?? false,
    customBlocklist: safety.autoMod?.customBlocklist ?? ['free nitro', 'crypto-airdrop', 'steam-gift-card'],
  });
  const [newKeywordInput, setNewKeywordInput] = useState('');

  // 4. Permissions
  const [permissions, setPermissions] = useState({
    restrictEveryoneMention: safety.permissions?.restrictEveryoneMention ?? true,
    disableUploadsUnverified: safety.permissions?.disableUploadsUnverified ?? false,
    require2faModeration: safety.permissions?.require2faModeration ?? false,
  });

  // Active modal state
  const [activeModal, setActiveModal] = useState<'raid' | 'dm' | 'automod' | 'permissions' | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // AutoMod Simulator state
  const [testMessage, setTestMessage] = useState('');
  const [testResult, setTestResult] = useState<{ allowed: boolean; reason?: string; rule?: string } | null>(null);
  const [isTestingAutoMod, setIsTestingAutoMod] = useState(false);

  // Incidents & Reports feed state
  const [incidents, setIncidents] = useState<ColonyAuditEntry[]>([]);
  const [reports, setReports] = useState<ColonyModReport[]>([]);
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);

  // Emergency Pause Invites state
  const [invitesPaused, setInvitesPaused] = useState(false);
  const [isTogglingPause, setIsTogglingPause] = useState(false);

  const { loadSafetyLists } = useSafetyEffects({
    activeColony,
    t,
    setRaidProtection,
    setDmSpamProtection,
    setAutoMod,
    setPermissions,
    setIncidents,
    setReports,
    setInvitesPaused,
    setTestResult,
  });

  // Compute enabled counts
  const raidCount = Object.values(raidProtection).filter(Boolean).length;
  const dmCount = Object.values(dmSpamProtection).filter(Boolean).length;
  const autoModCount =
    (autoMod.blockFlaggedWords ? 1 : 0) +
    (autoMod.blockSevereProfanity ? 1 : 0) +
    (autoMod.blockSpamRepeated ? 1 : 0) +
    (autoMod.blockEveryoneMentions ? 1 : 0) +
    (autoMod.customBlocklist.length > 0 ? 1 : 0);
  const permissionsCount = Object.values(permissions).filter(Boolean).length;

  const handleSaveSettings = async (sectionName: string) => {
    setIsSaving(true);
    try {
      const updatedSettings: ColonySafetySettings = {
        raidProtection,
        dmSpamProtection,
        autoMod,
        permissions,
      };
      const saved = await colonyApi.updateColonySafety(activeColony.id, updatedSettings);
      await onUpdateColony(activeColony.id, { safetySettings: saved || updatedSettings });
      toast.success(t('Pengaturan {{name}} berhasil diperbarui! 🛡️', { name: sectionName }));
      setActiveModal(null);
      loadSafetyLists();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan pengaturan keamanan'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleEmergencyPause = async () => {
    setIsTogglingPause(true);
    try {
      const res = await colonyApi.setPauseInvites(activeColony.id, {
        isPaused: !invitesPaused,
        pauseDuration: !invitesPaused ? '2 hours' : 'indefinite',
      });
      setInvitesPaused(Boolean(res?.isPaused));
      toast.success(
        res?.isPaused
          ? t('Undangan baru colony dijeda sementara (Lockdown Darurat).')
          : t('Tautan undangan colony diaktifkan kembali.'),
      );
      loadSafetyLists();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengubah status jeda undangan.'));
    } finally {
      setIsTogglingPause(false);
    }
  };

  const handleResolveReport = async (
    report: ColonyModReport,
    status: 'resolved' | 'dismissed',
    deleteMessage = false,
  ) => {
    setResolvingReportId(report.id);
    try {
      const res = await colonyApi.resolveColonyReport(activeColony.id, report.id, {
        status,
        deleteMessage,
      });
      setReports((prev) => prev.map((r) => (r.id === report.id ? res.report : r)));
      toast.success(
        deleteMessage
          ? t('Pesan pelanggaran dihapus dan laporan ditandai selesai.')
          : status === 'resolved'
          ? t('Laporan ditandai selesai.')
          : t('Laporan diabaikan.'),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses laporan moderasi.'));
    } finally {
      setResolvingReportId(null);
    }
  };

  const handleAddKeyword = () => {
    const val = newKeywordInput.trim().toLowerCase();
    if (!val) return;
    if (autoMod.customBlocklist.includes(val)) {
      toast.info(t('Kata ini sudah ada di daftar'));
      return;
    }
    setAutoMod((prev) => ({
      ...prev,
      customBlocklist: [...prev.customBlocklist, val],
    }));
    setNewKeywordInput('');
  };

  const handleRemoveKeyword = (keyword: string) => {
    setAutoMod((prev) => ({
      ...prev,
      customBlocklist: prev.customBlocklist.filter((k) => k !== keyword),
    }));
  };

  const handleRunSimulator = async () => {
    if (!testMessage.trim()) {
      setTestResult(null);
      return;
    }
    setIsTestingAutoMod(true);
    try {
      const res = await colonyApi.testAutoMod(activeColony.id, {
        content: testMessage,
        draftSafety: { raidProtection, dmSpamProtection, autoMod, permissions },
      });
      setTestResult({
        allowed: Boolean(res?.allowed),
        reason: res?.reason,
        rule: res?.rule,
      });
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menjalankan uji AutoMod di server.'));
    } finally {
      setIsTestingAutoMod(false);
    }
  };

  const handleTestMessageChange = (value: string) => {
    setTestMessage(value);
    setTestResult(null);
  };

  return (
    <div className="space-y-6 w-full text-foreground">
      <SafetySetupHeader
        invitesPaused={invitesPaused}
        isTogglingPause={isTogglingPause}
        onToggleEmergencyPause={handleToggleEmergencyPause}
        t={t}
      />

      <SafetySettingsList
        raidCount={raidCount}
        dmCount={dmCount}
        autoModCount={autoModCount}
        permissionsCount={permissionsCount}
        onEdit={setActiveModal}
        t={t}
      />

      <SafetySimulatorCard
        testMessage={testMessage}
        onTestMessageChange={handleTestMessageChange}
        onRunSimulator={handleRunSimulator}
        isTestingAutoMod={isTestingAutoMod}
        testResult={testResult}
        t={t}
      />

      <SafetyIncidentsCard incidents={incidents} t={t} />

      <SafetyReportsCard
        reports={reports}
        resolvingReportId={resolvingReportId}
        onResolve={handleResolveReport}
        t={t}
      />

      <SafetyModals
        activeModal={activeModal}
        onCloseModal={() => setActiveModal(null)}
        isSaving={isSaving}
        onSaveSettings={handleSaveSettings}
        raidProtection={raidProtection}
        setRaidProtection={setRaidProtection}
        dmSpamProtection={dmSpamProtection}
        setDmSpamProtection={setDmSpamProtection}
        autoMod={autoMod}
        setAutoMod={setAutoMod}
        newKeywordInput={newKeywordInput}
        setNewKeywordInput={setNewKeywordInput}
        onAddKeyword={handleAddKeyword}
        onRemoveKeyword={handleRemoveKeyword}
        permissions={permissions}
        setPermissions={setPermissions}
        t={t}
      />
    </div>
  );
}
