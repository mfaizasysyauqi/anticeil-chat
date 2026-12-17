import { useState, useMemo, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { coloniesApi as colonyApi } from '@/shared/api/colonies/colonies-api';
import type { Colony, ColonyChannel } from '@/core/types';

export function useAnalyticsTab({
  activeColony,
  channels,
  onUpdateColony,
  onClose,
  t,
}: {
  activeColony: Colony;
  channels: ColonyChannel[];
  onUpdateColony?: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const colonyChannels = useMemo(() => {
    const list = channels.filter(
      (c) => (c.colonyId || 'anticeil') === activeColony?.id,
    );
    return list.length > 0 ? list : channels;
  }, [channels, activeColony?.id]);

  const textChannels = useMemo(() => {
    return colonyChannels.filter(
      (c) => !c.type || c.type === 'text' || c.type === 'forum',
    );
  }, [colonyChannels]);

  const voiceChannels = useMemo(() => {
    return colonyChannels.filter((c) => c.type === 'voice');
  }, [colonyChannels]);

  const initialSettings = activeColony.engagementSettings || {};

  const [sendWelcomeMessage, setSendWelcomeMessage] = useState(
    initialSettings.sendWelcomeMessage !== false,
  );
  const [replyWelcomeSticker, setReplyWelcomeSticker] = useState(
    initialSettings.replyWelcomeSticker !== false,
  );
  const [sendBoostMessage, setSendBoostMessage] = useState(
    initialSettings.sendBoostMessage !== false,
  );
  const [sendSetupTips, setSendSetupTips] = useState(
    initialSettings.sendSetupTips !== false,
  );
  const [systemChannelId, setSystemChannelId] = useState(
    initialSettings.systemChannelId ||
      textChannels[0]?.id ||
      colonyChannels[0]?.id ||
      '',
  );

  const [activityFeedEnabled, setActivityFeedEnabled] = useState(
    initialSettings.activityFeedEnabled !== false,
  );

  const [defaultNotifications, setDefaultNotifications] = useState<'all' | 'mentions'>(
    initialSettings.defaultNotifications || 'all',
  );

  const [afkChannelId, setAfkChannelId] = useState<string>(
    initialSettings.afkChannelId || 'none',
  );
  const [afkTimeout, setAfkTimeout] = useState<number>(
    initialSettings.afkTimeout || 300,
  );

  const [widgetEnabled, setWidgetEnabled] = useState(
    Boolean(initialSettings.widgetEnabled),
  );
  const [isTestingMsg, setIsTestingMsg] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (updates: Partial<Colony>) => {
      if (!onUpdateColony) return;
      await onUpdateColony(activeColony.id, updates);
    },
  });

  const testMessageMutation = useMutation({
    mutationFn: (payload: { kind: 'welcome' | 'boost' | 'tips'; systemChannelId?: string }) =>
      colonyApi.sendTestSystemMessage(activeColony.id, {
        kind: payload.kind,
        systemChannelId: payload.systemChannelId,
        force: true,
      }),
  });

  useEffect(() => {
    const s = activeColony.engagementSettings || {};
    setSendWelcomeMessage(s.sendWelcomeMessage !== false);
    setReplyWelcomeSticker(s.replyWelcomeSticker !== false);
    setSendBoostMessage(s.sendBoostMessage !== false);
    setSendSetupTips(s.sendSetupTips !== false);
    setSystemChannelId(s.systemChannelId || textChannels[0]?.id || colonyChannels[0]?.id || '');
    setActivityFeedEnabled(s.activityFeedEnabled !== false);
    setDefaultNotifications(s.defaultNotifications || 'all');
    setAfkChannelId(
      s.afkChannelId && voiceChannels.some((v) => v.id === s.afkChannelId)
        ? s.afkChannelId
        : 'none',
    );
    setAfkTimeout(s.afkTimeout || 300);
    setWidgetEnabled(Boolean(s.widgetEnabled));
  }, [activeColony.id, activeColony.engagementSettings, textChannels, voiceChannels, colonyChannels]);

  const appOrigin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const widgetIframeSnippet = `<iframe src="${appOrigin}/widget?id=${activeColony.id}&theme=dark" width="350" height="500" allowtransparency="true" frameborder="0" sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin allow-scripts"></iframe>`;
  const widgetApiUrl = `${appOrigin}/api/guilds/${activeColony.id}/widget.json`;

  const handleSave = async () => {
    if (!onUpdateColony) return;
    try {
      await saveMutation.mutateAsync({
        engagementSettings: {
          sendWelcomeMessage,
          replyWelcomeSticker,
          sendBoostMessage,
          sendSetupTips,
          systemChannelId,
          activityFeedEnabled,
          defaultNotifications,
          afkChannelId: afkChannelId === 'none' ? null : afkChannelId,
          afkTimeout,
          widgetEnabled,
        },
      });
      toast.success(t('Pengaturan Keterlibatan berhasil disimpan!'));
      onClose?.();
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menyimpan pengaturan Keterlibatan'));
    }
  };

  const handleSendTestSystemMessage = async (kind: 'welcome' | 'boost' | 'tips') => {
    setIsTestingMsg(kind);
    try {
      await testMessageMutation.mutateAsync({
        kind,
        systemChannelId: systemChannelId || textChannels[0]?.id,
      });
      toast.success(t('Pesan sistem berhasil dikirim ke saluran tujuan!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengirim pesan sistem uji coba'));
    } finally {
      setIsTestingMsg(null);
    }
  };

  return {
    colonyChannels,
    textChannels,
    voiceChannels,
    sendWelcomeMessage,
    setSendWelcomeMessage,
    replyWelcomeSticker,
    setReplyWelcomeSticker,
    sendBoostMessage,
    setSendBoostMessage,
    sendSetupTips,
    setSendSetupTips,
    systemChannelId,
    setSystemChannelId,
    activityFeedEnabled,
    setActivityFeedEnabled,
    defaultNotifications,
    setDefaultNotifications,
    afkChannelId,
    setAfkChannelId,
    afkTimeout,
    setAfkTimeout,
    widgetEnabled,
    setWidgetEnabled,
    isSaving: saveMutation.isPending,
    isTestingMsg,
    widgetIframeSnippet,
    widgetApiUrl,
    handleSave,
    handleSendTestSystemMessage,
  };
}
