import { useState, useEffect, useCallback } from 'react';
import { Play, Pause } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import type { Colony, ColonySafetySettings, ColonyAuditEntry, ColonyModReport } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { getSocket } from '@/core/providers/socket-provider';
import { SafetyModals } from './safety/safety-modals';
import { SafetySettingsList } from './safety/safety-settings-list';
import { SafetySimulatorCard } from './safety/safety-simulator-card';
import { SafetyIncidentsCard } from './safety/safety-incidents-card';
import { SafetyReportsCard } from './safety/safety-reports-card';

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

  const loadSafetyLists = useCallback(() => {
    if (!activeColony?.id) return;
    colonyApi.getColonySafetyIncidents(activeColony.id).then(setIncidents).catch(() => {});
    colonyApi.getColonyReports(activeColony.id).then(setReports).catch(() => {});
    colonyApi.getPauseInvites(activeColony.id).then((res) => setInvitesPaused(Boolean(res?.isPaused))).catch(() => {});
  }, [activeColony?.id]);

  // Reset form states when activeColony switches & fetch live lists
  useEffect(() => {
    const s = activeColony?.safetySettings || {};
    setRaidProtection({
      captchaOnJoin: s.raidProtection?.captchaOnJoin ?? true,
      raidAlerts: s.raidProtection?.raidAlerts ?? true,
      autoPauseInvites: s.raidProtection?.autoPauseInvites ?? false,
    });
    setDmSpamProtection({
      filterExplicitMedia: s.dmSpamProtection?.filterExplicitMedia ?? true,
      blockKnownSpam: s.dmSpamProtection?.blockKnownSpam ?? true,
      rateLimitNewMembers: s.dmSpamProtection?.rateLimitNewMembers ?? true,
      warnUnverifiedLinks: s.dmSpamProtection?.warnUnverifiedLinks ?? true,
      filterInvites: s.dmSpamProtection?.filterInvites ?? true,
    });
    setAutoMod({
      blockFlaggedWords: s.autoMod?.blockFlaggedWords ?? true,
      blockSevereProfanity: s.autoMod?.blockSevereProfanity ?? false,
      blockSpamRepeated: s.autoMod?.blockSpamRepeated ?? false,
      blockEveryoneMentions: s.autoMod?.blockEveryoneMentions ?? false,
      customBlocklist: s.autoMod?.customBlocklist ?? ['free nitro', 'crypto-airdrop', 'steam-gift-card'],
    });
    setPermissions({
      restrictEveryoneMention: s.permissions?.restrictEveryoneMention ?? true,
      disableUploadsUnverified: s.permissions?.disableUploadsUnverified ?? false,
      require2faModeration: s.permissions?.require2faModeration ?? false,
    });
    setTestResult(null);
    loadSafetyLists();
  }, [activeColony?.id, loadSafetyLists]);

  // Real-time socket listener for safety alerts & member reports
  useEffect(() => {
    if (!activeColony?.id) return;
    const s = getSocket();

    const handleSafetyAlert = (alertData: any) => {
      if (alertData?.hubId && alertData.hubId !== activeColony.id) return;
      if (alertData?.type === 'INVITES_PAUSED') setInvitesPaused(true);
      const newEntry: ColonyAuditEntry = {
        id: `inc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        colonyId: activeColony.id,
        action: alertData?.type || 'AUTOMOD_BLOCK',
        actorName: 'AutoMod',
        targetName: alertData?.senderName || 'Member',
        details: {
          matchedKeyword: alertData?.matchedKeyword,
          reason: alertData?.reason,
          channelId: alertData?.channelId,
          timestamp: alertData?.timestamp || new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
      };
      setIncidents((prev) => [newEntry, ...prev]);
      toast.warning(
        t('[Peringatan Keamanan] {{type}}: {{reason}}.', { type: alertData?.type || 'AutoMod', reason: alertData?.matchedKeyword || alertData?.reason || 'pelanggaran terdeteksi' })
      );
    };

    const handleReportCreated = (rep: ColonyModReport) => {
      if (!rep || rep.hubId !== activeColony.id) return;
      setReports((prev) => [rep, ...prev.filter((r) => r.id !== rep.id)]);
    };

    const handleSafetyUpdated = (data: any) => {
      if (data?.hubId === activeColony.id && data?.safetySettings) {
        const live = data.safetySettings;
        if (live.raidProtection) setRaidProtection(live.raidProtection);
        if (live.dmSpamProtection) setDmSpamProtection(live.dmSpamProtection);
        if (live.autoMod) setAutoMod(live.autoMod);
        if (live.permissions) setPermissions(live.permissions);
      }
    };

    s.on('COMMUNITY_SAFETY_ALERT', handleSafetyAlert);
    s.on('COMMUNITY_MOD_REPORT_CREATED', handleReportCreated);
    s.on('COMMUNITY_SAFETY_UPDATED', handleSafetyUpdated);

    return () => {
      s.off('COMMUNITY_SAFETY_ALERT', handleSafetyAlert);
      s.off('COMMUNITY_MOD_REPORT_CREATED', handleReportCreated);
      s.off('COMMUNITY_SAFETY_UPDATED', handleSafetyUpdated);
    };
  }, [activeColony.id, t]);

  // Load live safety settings on colony change
  useEffect(() => {
    colonyApi.getColonySafety(activeColony.id).then((live) => {
      if (live) {
        if (live.raidProtection) {
          setRaidProtection((p) => ({
            ...p,
            captchaOnJoin: live.raidProtection?.captchaOnJoin ?? p.captchaOnJoin,
            raidAlerts: live.raidProtection?.raidAlerts ?? p.raidAlerts,
            autoPauseInvites: live.raidProtection?.autoPauseInvites ?? p.autoPauseInvites,
          }));
        }
        if (live.dmSpamProtection) {
          setDmSpamProtection((p) => ({
            ...p,
            filterExplicitMedia: live.dmSpamProtection?.filterExplicitMedia ?? p.filterExplicitMedia,
            blockKnownSpam: live.dmSpamProtection?.blockKnownSpam ?? p.blockKnownSpam,
            rateLimitNewMembers: live.dmSpamProtection?.rateLimitNewMembers ?? p.rateLimitNewMembers,
            warnUnverifiedLinks: live.dmSpamProtection?.warnUnverifiedLinks ?? p.warnUnverifiedLinks,
            filterInvites: live.dmSpamProtection?.filterInvites ?? p.filterInvites,
          }));
        }
        if (live.autoMod) {
          setAutoMod((p) => ({
            ...p,
            blockFlaggedWords: live.autoMod?.blockFlaggedWords ?? p.blockFlaggedWords,
            blockSevereProfanity: live.autoMod?.blockSevereProfanity ?? p.blockSevereProfanity,
            blockSpamRepeated: live.autoMod?.blockSpamRepeated ?? p.blockSpamRepeated,
            blockEveryoneMentions: live.autoMod?.blockEveryoneMentions ?? p.blockEveryoneMentions,
            customBlocklist: live.autoMod?.customBlocklist ?? p.customBlocklist,
          }));
        }
        if (live.permissions) {
          setPermissions((p) => ({
            ...p,
            restrictEveryoneMention: live.permissions?.restrictEveryoneMention ?? p.restrictEveryoneMention,
            disableUploadsUnverified: live.permissions?.disableUploadsUnverified ?? p.disableUploadsUnverified,
            require2faModeration: live.permissions?.require2faModeration ?? p.require2faModeration,
          }));
        }
      }
    }).catch(() => {});
  }, [activeColony.id]);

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
      <SettingsPageHeader
        title={t('Safety Setup & AutoMod')}
        badge={
          <SettingsBadge tone={invitesPaused ? 'warning' : 'primary'} className="uppercase tracking-wider">
            {invitesPaused ? t('Invites Paused') : t('Active Guard')}
          </SettingsBadge>
        }
        description={t('Konfigurasikan perlindungan anti-raid, filter DM & spam, aturan sensor otomatis AutoMod, serta izin keamanan.')}
        actions={
          <SettingsButton
            variant={invitesPaused ? 'outline' : 'destructive'}
            disabled={isTogglingPause}
            onClick={handleToggleEmergencyPause}
            className="shrink-0"
          >
            {invitesPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span>{invitesPaused ? t('Aktifkan Undangan') : t('Jeda Undangan (Darurat)')}</span>
          </SettingsButton>
        }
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
