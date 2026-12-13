import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Colony, ColonyChannel, ColonyMessage } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { getEffectivePlanId, hasDmAutoTranslateAccess } from '@/shared/contracts/billing/plan-entitlements';
import { openUpgradeSubscription } from '@/shared/api/atlas-agent/ai-credits-service';
import {
  fetchTranslationStatus,
  getCachedClientTranslation,
  getRoomTranslatePref,
  isTriviallyUntranslatableText,
  requestChatTranslations,
  resolvePlainMessageText,
  saveRoomTranslatePref,
  toggleColonyChannelAutoTranslate,
  type CachedMessageTranslation,
  type SupportedTranslateLang,
  type TranslationStatusResponse,
} from '@/shared/services/translation-service';

export interface MessageTranslationViewState extends CachedMessageTranslation {
  visible: boolean;
}

export function useChatTranslations(params: {
  activeChannel: ColonyChannel | null;
  activeColony: Colony | null;
  messages: ColonyMessage[];
  currentUserId?: string;
}) {
  const { activeChannel, activeColony, messages, currentUserId } = params;
  const { t, locale } = useTranslation();

  const defaultLang: SupportedTranslateLang = locale === 'en' ? 'en' : 'id';
  const channelId = activeChannel?.id || '';

  const roomScope = useMemo<'colony' | 'dm' | 'group_dm'>(() => {
    if (!activeChannel) return 'colony';
    if (activeChannel.isGroupDm || activeChannel.id?.startsWith('gdm-')) return 'group_dm';
    if (
      activeChannel.isDirectMessage ||
      activeChannel.category === 'DIRECT MESSAGES' ||
      activeChannel.id?.startsWith('dm-')
    ) {
      return 'dm';
    }
    return 'colony';
  }, [activeChannel]);

  const colonyId = roomScope === 'colony' ? activeChannel?.colonyId || activeColony?.id : undefined;

  const [pref, setPref] = useState(() => getRoomTranslatePref(channelId, defaultLang));
  const [serverStatus, setServerStatus] = useState<TranslationStatusResponse | null>(null);
  const [translations, setTranslations] = useState<Record<string, MessageTranslationViewState>>({});
  const [translatingIds, setTranslatingIds] = useState<Record<string, boolean>>({});

  const inFlightBatchRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setPref(getRoomTranslatePref(channelId, defaultLang));
    setTranslations({});
    inFlightBatchRef.current.clear();
  }, [channelId, defaultLang]);

  const refreshStatus = useCallback(() => {
    if (!channelId) return;
    fetchTranslationStatus({ colonyId, channelId })
      .then((res) => {
        if (res && typeof res.plan === 'string') {
          setServerStatus(res);
          // If Colony channel has shared Auto-Translate active via Boost, reflect automatically if user hasn't explicitly disabled it
          if (roomScope === 'colony' && res.isChannelAutoTranslateEnabled) {
            const rawSaved = typeof window !== 'undefined' ? localStorage.getItem('anticeil_room_tr_prefs_v1') : null;
            const parsed = rawSaved ? JSON.parse(rawSaved) : null;
            if (!parsed?.[channelId]) {
              setPref((prev) => ({ ...prev, autoEnabled: true }));
            }
          }
        }
      })
      .catch(() => {});
  }, [channelId, colonyId, roomScope]);

  useEffect(() => {
    refreshStatus();
    window.addEventListener('anticeil_subscription_changed', refreshStatus);
    window.addEventListener('anticeil_colony_boost_updated', refreshStatus);
    return () => {
      window.removeEventListener('anticeil_subscription_changed', refreshStatus);
      window.removeEventListener('anticeil_colony_boost_updated', refreshStatus);
    };
  }, [refreshStatus]);

  const localPlanId = getEffectivePlanId();
  const effectivePlan = serverStatus?.plan || localPlanId;
  const colonyBoostTier =
    serverStatus?.colonyBoostTier ?? Number(activeColony?.boostTier || 0);

  const canUseAutoTranslate =
    roomScope === 'colony'
      ? colonyBoostTier >= 1
      : hasDmAutoTranslateAccess(effectivePlan);

  const effectiveAutoEnabled = Boolean(canUseAutoTranslate && pref.autoEnabled);

  // Hydrate instant synchronous cache hits for visible messages cleanly
  useEffect(() => {
    if (!effectiveAutoEnabled || messages.length === 0) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const candidates: { id: string; plainText: string; isE2ee: boolean }[] = [];
      const immediateHits: Record<string, MessageTranslationViewState> = {};

      // Translate newest messages first (max 24 most recent non-trivial messages in view)
      const recentSlice = messages.slice(-24);
      for (const msg of recentSlice) {
        if (!msg.content || msg.senderRole === 'system') continue;
        if (msg.senderId && currentUserId && msg.senderId === currentUserId) continue;
        if (translations[msg.id]?.visible || inFlightBatchRef.current.has(msg.id)) continue;

        const resolved = await resolvePlainMessageText(msg.content, msg.channelId);
        if (!resolved.text || isTriviallyUntranslatableText(resolved.text)) continue;

        const hit = getCachedClientTranslation(resolved.text, pref.targetLang);
        if (hit) {
          immediateHits[msg.id] = { ...hit, visible: !hit.sameLanguage };
          continue;
        }
        candidates.push({ id: msg.id, plainText: resolved.text, isE2ee: resolved.isE2ee });
      }

      if (cancelled) return;
      if (Object.keys(immediateHits).length > 0) {
        setTranslations((prev) => ({ ...prev, ...immediateHits }));
      }
      if (candidates.length === 0) return;

      for (const c of candidates) inFlightBatchRef.current.add(c.id);
      try {
        const res = await requestChatTranslations({
          targetLang: pref.targetLang,
          scope: roomScope,
          mode: 'auto',
          colonyId,
          channelId,
          items: candidates,
        });
        if (cancelled) return;
        setTranslations((prev) => {
          const next = { ...prev };
          for (const [id, entry] of Object.entries(res.results)) {
            next[id] = { ...entry, visible: !entry.sameLanguage };
          }
          return next;
        });
      } catch (err: any) {
        const msg = String(err?.message || '');
        if (err?.status === 403) {
          setPref((p) => {
            const next = { ...p, autoEnabled: false };
            saveRoomTranslatePref(channelId, next);
            return next;
          });
          if (msg) toast.info(msg);
        }
      } finally {
        for (const c of candidates) inFlightBatchRef.current.delete(c.id);
      }
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    effectiveAutoEnabled,
    messages,
    pref.targetLang,
    roomScope,
    colonyId,
    channelId,
    currentUserId,
    translations,
  ]);

  const handleToggleAutoTranslate = useCallback(async () => {
    if (!channelId) return;

    if (roomScope !== 'colony' && !hasDmAutoTranslateAccess(effectivePlan)) {
      toast.info(t('Auto-Translate di DM & Group DM membutuhkan paket Pollen, Nectar, atau Royal.'));
      openUpgradeSubscription('nectar_basic');
      return;
    }

    if (roomScope === 'colony' && colonyBoostTier < 1) {
      toast.info(t('Auto-Translate di Colony membutuhkan Colony Boost Level 1 (min. 2 Boost). Gunakan tombol "Lihat Terjemahan" per pesan.'));
      return;
    }

    const nextEnabled = !pref.autoEnabled;
    if (
      roomScope === 'colony' &&
      colonyId &&
      colonyBoostTier === 1 &&
      nextEnabled &&
      !serverStatus?.enabledColonyChannels?.includes(channelId)
    ) {
      try {
        await toggleColonyChannelAutoTranslate({
          colonyId,
          channelId,
          enabled: true,
        });
        refreshStatus();
      } catch (err: any) {
        toast.error(err?.message || t('Gagal mengaktifkan Auto-Translate channel Colony.'));
        return;
      }
    }

    const nextPref = { ...pref, autoEnabled: nextEnabled };
    setPref(nextPref);
    saveRoomTranslatePref(channelId, nextPref);

    if (!nextEnabled) {
      setTranslations({});
      toast.success(t('Auto-Translate dinonaktifkan untuk percakapan ini.'));
    } else {
      toast.success(
        t('Auto-Translate aktif ({{lang}})', {
          lang: pref.targetLang.toUpperCase(),
        }),
      );
    }
  }, [
    channelId,
    roomScope,
    effectivePlan,
    colonyBoostTier,
    colonyId,
    serverStatus?.enabledColonyChannels,
    pref,
    refreshStatus,
    t,
  ]);

  const handleChangeTargetLang = useCallback(
    (lang: SupportedTranslateLang) => {
      if (!channelId) return;
      const nextPref = { ...pref, targetLang: lang };
      setPref(nextPref);
      saveRoomTranslatePref(channelId, nextPref);
      setTranslations({});
    },
    [channelId, pref],
  );

  const handleTranslateMessage = useCallback(
    async (msg: ColonyMessage) => {
      if (!msg?.content) return;
      const existing = translations[msg.id];
      if (existing) {
        setTranslations((prev) => ({
          ...prev,
          [msg.id]: { ...existing, visible: !existing.visible },
        }));
        return;
      }

      setTranslatingIds((prev) => ({ ...prev, [msg.id]: true }));
      try {
        const resolved = await resolvePlainMessageText(msg.content, msg.channelId);
        if (!resolved.text || isTriviallyUntranslatableText(resolved.text)) {
          toast.info(t('Pesan tidak memiliki teks yang perlu diterjemahkan.'));
          return;
        }

        const res = await requestChatTranslations({
          targetLang: pref.targetLang,
          scope: roomScope,
          mode: 'manual',
          colonyId,
          channelId: msg.channelId || channelId,
          items: [{ id: msg.id, plainText: resolved.text, isE2ee: resolved.isE2ee }],
        });

        const entry = res.results[msg.id];
        if (entry) {
          if (entry.provider === 'fallback' && entry.sameLanguage) {
            toast.error(t('Layanan terjemahan belum tersedia. Coba lagi nanti.'));
            return;
          }
          setTranslations((prev) => ({
            ...prev,
            [msg.id]: { ...entry, visible: true },
          }));
        }
        if (res.quota && res.quota.limit !== null) {
          setServerStatus((prev) =>
            prev
              ? {
                  ...prev,
                  manualUsedToday: res.quota!.usedToday,
                  manualRemaining: res.quota!.remaining,
                }
              : prev,
          );
        }
      } catch (err: any) {
        if (err?.status === 402) {
          toast.error(err.message || t('Batas 20 terjemahan gratis harian tercapai.'));
          openUpgradeSubscription('nectar_basic');
        } else {
          toast.error(err?.message || t('Gagal menerjemahkan pesan.'));
        }
      } finally {
        setTranslatingIds((prev) => {
          const next = { ...prev };
          delete next[msg.id];
          return next;
        });
      }
    },
    [translations, pref.targetLang, roomScope, colonyId, channelId, t],
  );

  const handleHideTranslation = useCallback((messageId: string) => {
    setTranslations((prev) => {
      const cur = prev[messageId];
      if (!cur) return prev;
      return { ...prev, [messageId]: { ...cur, visible: false } };
    });
  }, []);

  return {
    roomScope,
    targetLang: pref.targetLang,
    autoEnabled: effectiveAutoEnabled,
    canUseAutoTranslate,
    colonyBoostTier,
    serverStatus,
    translations,
    translatingIds,
    handleToggleAutoTranslate,
    handleChangeTargetLang,
    handleTranslateMessage,
    handleHideTranslation,
  };
}
