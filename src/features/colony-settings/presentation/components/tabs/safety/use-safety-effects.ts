import { useCallback, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import type { Colony, ColonyAuditEntry, ColonyModReport } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { getSocket } from '@/core/providers/socket-provider';
import type {
  AutoModState,
  AutoModTestResult,
  DmSpamProtectionState,
  PermissionsState,
  RaidProtectionState,
} from '@/features/colony-settings/presentation/components/tabs/safety/safety-state-types';

interface UseSafetyEffectsParams {
  activeColony: Colony;
  t: (key: string, params?: Record<string, any>) => string;
  setRaidProtection: Dispatch<SetStateAction<RaidProtectionState>>;
  setDmSpamProtection: Dispatch<SetStateAction<DmSpamProtectionState>>;
  setAutoMod: Dispatch<SetStateAction<AutoModState>>;
  setPermissions: Dispatch<SetStateAction<PermissionsState>>;
  setIncidents: Dispatch<SetStateAction<ColonyAuditEntry[]>>;
  setReports: Dispatch<SetStateAction<ColonyModReport[]>>;
  setInvitesPaused: Dispatch<SetStateAction<boolean>>;
  setTestResult: Dispatch<SetStateAction<AutoModTestResult>>;
}

export function useSafetyEffects({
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
}: UseSafetyEffectsParams) {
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

  return { loadSafetyLists };
}
