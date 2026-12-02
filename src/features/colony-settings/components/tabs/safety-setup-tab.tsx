import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  MessageSquare,
  Bot,
  ShieldCheck,
  Check,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsListCard,
  SettingsListRow,
  SettingsButton,
  SettingsCard,
  SettingsInput,
  SettingsBanner,
  SettingsEmptyState,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import type { Colony, ColonySafetySettings, ColonyAuditEntry } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { getSocket } from '@/providers/socket-provider';
import { SafetyModals } from './safety/safety-modals';

interface SafetySetupTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function SafetySetupTab({
  activeColony,
  onUpdateColony,
  onClose,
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
  const [testResult, setTestResult] = useState<{ allowed: boolean; reason?: string } | null>(null);

  // Incidents feed state
  const [incidents, setIncidents] = useState<ColonyAuditEntry[]>([]);
  const [isLoadingIncidents, setIsLoadingIncidents] = useState(false);

  // Load incidents
  useEffect(() => {
    if (!activeColony?.id) return;
    setIsLoadingIncidents(true);
    colonyApi.getColonySafetyIncidents(activeColony.id)
      .then(setIncidents)
      .catch(() => {})
      .finally(() => setIsLoadingIncidents(false));
  }, [activeColony?.id]);

  // Real-time socket listener for safety alerts
  useEffect(() => {
    if (!activeColony?.id) return;
    const s = getSocket();

    const handleSafetyAlert = (alertData: any) => {
      if (alertData?.hubId && alertData.hubId !== activeColony.id) return;
      const newEntry: ColonyAuditEntry = {
        id: `inc_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        colonyId: activeColony.id,
        action: alertData?.type || 'AUTOMOD_BLOCK',
        actorName: 'AutoMod',
        targetName: alertData?.senderName || 'Member',
        details: {
          matchedKeyword: alertData?.matchedKeyword,
          channelId: alertData?.channelId,
          timestamp: alertData?.timestamp || new Date().toISOString(),
        },
        createdAt: new Date().toISOString(),
      };
      setIncidents((prev) => [newEntry, ...prev]);
      toast.warning(
        t(`[Peringatan AutoMod] Pesan diblokir untuk ${alertData?.senderName || 'anggota'}: kata "${alertData?.matchedKeyword || 'terlarang'}" terdeteksi.`)
      );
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
    s.on('COMMUNITY_SAFETY_UPDATED', handleSafetyUpdated);

    return () => {
      s.off('COMMUNITY_SAFETY_ALERT', handleSafetyAlert);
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
      await colonyApi.updateColonySafety(activeColony.id, updatedSettings);
      await onUpdateColony(activeColony.id, { safetySettings: updatedSettings });
      toast.success(t(`Pengaturan ${sectionName} berhasil diperbarui! 🛡️`));
      setActiveModal(null);
    } catch {
      toast.error(t('Gagal menyimpan pengaturan keamanan'));
    } finally {
      setIsSaving(false);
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

  const handleRunSimulator = () => {
    if (!testMessage.trim()) {
      setTestResult(null);
      return;
    }
    const raw = testMessage.toLowerCase();

    // 1. Check @everyone mentions
    if (autoMod.blockEveryoneMentions && (raw.includes('@everyone') || raw.includes('@here'))) {
      setTestResult({
        allowed: false,
        reason: 'Penyebutan @everyone atau @here diblokir oleh aturan AutoMod.',
      });
      return;
    }

    // 2. Check custom keyword blocklist
    const matched = autoMod.customBlocklist.find((k) => k && raw.includes(k.toLowerCase()));
    if (matched) {
      setTestResult({
        allowed: false,
        reason: `Ditemukan kata/frasa terlarang ("${matched}").`,
      });
      return;
    }

    // 3. Check severe profanity
    if (autoMod.blockSevereProfanity) {
      const severeWords = ['anjing', 'bangsat', 'babi', 'kontol', 'memek', 'ngentot', 'fuck', 'bitch', 'asshole'];
      const matchedProf = severeWords.find((w) => raw.includes(w));
      if (matchedProf) {
        setTestResult({
          allowed: false,
          reason: 'Mengandung kata-kata kasar atau ujaran yang dilarang.',
        });
        return;
      }
    }

    setTestResult({ allowed: true });
  };

  return (
    <div className="space-y-6 w-full pb-16 text-foreground">
      <SettingsPageHeader
        title={t('Safety Setup & AutoMod')}
        badge={
          <SettingsBadge tone="primary" className="uppercase tracking-wider">
            Active Guard
          </SettingsBadge>
        }
        description={t('Konfigurasikan perlindungan anti-raid, filter DM & spam, aturan sensor otomatis AutoMod, serta izin keamanan.')}
      />

      {/* Main Container Card */}
      <SettingsListCard>
        {/* 1. Raid Protection and CAPTCHA */}
        <SettingsListRow interactive>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('Raid Protection and CAPTCHA')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} of {{total}} enabled', { count: raidCount, total: 3 })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            onClick={() => setActiveModal('raid')}
            className="shrink-0"
          >
            {t('Edit')}
          </SettingsButton>
        </SettingsListRow>

        {/* 2. DM and Spam Protection */}
        <SettingsListRow interactive>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('DM and Spam Protection')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} of {{total}} enabled', { count: dmCount, total: 5 })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            onClick={() => setActiveModal('dm')}
            className="shrink-0"
          >
            {t('Edit')}
          </SettingsButton>
        </SettingsListRow>

        {/* 3. AutoMod */}
        <SettingsListRow interactive>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-primary/50 bg-transparent flex items-center justify-center text-primary shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('AutoMod Rules & Keyword Filter')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} of {{total}} enabled', { count: autoModCount, total: 5 })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            onClick={() => setActiveModal('automod')}
            className="shrink-0"
          >
            {t('Edit')}
          </SettingsButton>
        </SettingsListRow>

        {/* 4. Permissions */}
        <SettingsListRow interactive>
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl border border-success/50 bg-transparent flex items-center justify-center text-success shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('Permissions & Verification Gates')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} of {{total}} enabled', { count: permissionsCount, total: 3 })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            onClick={() => setActiveModal('permissions')}
            className="shrink-0"
          >
            {t('Edit')}
          </SettingsButton>
        </SettingsListRow>
      </SettingsListCard>

      {/* AutoMod Live Simulator Sandbox */}
      <SettingsCard padding="lg" className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-bold text-foreground">
            {t('Simulator Uji Coba AutoMod')}
          </h3>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('Uji coba apakah sebuah pesan atau tautan akan terblokir oleh aturan AutoMod komunitas Anda.')}
        </p>

        <div className="flex items-center gap-2 pt-1">
          <SettingsInput
            value={testMessage}
            onChange={(e) => {
              setTestMessage(e.target.value);
              setTestResult(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRunSimulator();
            }}
            placeholder="contoh: halo @everyone ada promo free nitro atau crypto-airdrop..."
          />
          <SettingsButton
            variant="primary"
            size="default"
            onClick={handleRunSimulator}
            disabled={!testMessage.trim()}
            className="shrink-0"
          >
            {t('Uji Pesan')}
          </SettingsButton>
        </div>

        {testResult && (
          <SettingsBanner
            tone={testResult.allowed ? 'success' : 'destructive'}
            icon={
              testResult.allowed ? (
                <Check className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )
            }
          >
            {testResult.allowed ? (
              <>
                <span className="font-bold">{t('Lolos Pemeriksaan')}</span>: {t('Pesan ini aman dan akan diizinkan oleh AutoMod.')}
              </>
            ) : (
              <>
                <span className="font-bold">{t('Terblokir oleh AutoMod')}</span>: {testResult.reason}
              </>
            )}
          </SettingsBanner>
        )}
      </SettingsCard>

      {/* AutoMod Incident History & Security Alerts Feed */}
      <SettingsCard padding="lg" className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-warning" />
            <h3 className="text-sm font-bold text-foreground">
              {t('Log Insiden AutoMod & Peringatan Keamanan')}
            </h3>
            <SettingsBadge tone="warning">
              {incidents.length} {t('kejadian')}
            </SettingsBadge>
          </div>
          <span className="text-[10px] text-muted-foreground">
            {t('Realtime Socket Updates')}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {t('Riwayat penegakan otomatis AutoMod, pemblokiran kata terlarang, proteksi anti-raid, dan pembaruan keamanan colony.')}
        </p>

        {incidents.length === 0 ? (
          <SettingsEmptyState
            icon={<ShieldCheck className="w-5 h-5 text-success" />}
            title={t('Tidak Ada Insiden Pelanggaran')}
            description={t('Colony Anda aman dan seluruh pesan yang dikirim mematuhi standar keamanan komunitas.')}
            className="py-6"
          />
        ) : (
          <SettingsListCard className="max-h-56 overflow-y-auto custom-scrollbar">
            {incidents.map((inc) => {
              const details = (inc.details as any) || {};
              const isBlock = inc.action === 'AUTOMOD_BLOCK';
              return (
                <SettingsListRow key={inc.id} interactive className="p-3 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={
                        isBlock
                          ? 'w-7 h-7 rounded-lg border border-destructive/50 text-destructive flex items-center justify-center shrink-0'
                          : 'w-7 h-7 rounded-lg border border-primary/50 text-primary flex items-center justify-center shrink-0'
                      }
                    >
                      {isBlock ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-foreground truncate">
                          {inc.targetName || inc.actorName}
                        </span>
                        <SettingsBadge className="rounded-sm font-mono py-0">
                          {inc.action}
                        </SettingsBadge>
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {details.matchedKeyword
                          ? `Kata terlarang: "${details.matchedKeyword}"`
                          : details.channelId
                          ? `Saluran: #${details.channelId}`
                          : inc.action}
                      </p>
                    </div>
                  </div>

                  <span className="text-[10px] text-muted-foreground shrink-0 font-mono">
                    {new Date(inc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </SettingsListRow>
              );
            })}
          </SettingsListCard>
        )}
      </SettingsCard>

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
