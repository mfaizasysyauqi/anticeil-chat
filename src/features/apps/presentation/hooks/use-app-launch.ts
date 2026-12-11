import { useTranslation } from '@/core/i18n/index';
import { resolveAtlasCopilotAlias, ANTICEIL_APPS, type VoiceAppDefinition } from '@/features/voice/data/voice-activities';
import type { ColonyChannel, ColonyMember } from '@/features/chat/domain/entities/chat-types';

export interface UseAppLaunchParams {
  appList: VoiceAppDefinition[];
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  socket?: any;
  channels: ColonyChannel[];
  activeCallChannelId?: string | null;
  onLaunchActivity: (appId: string, fromChat?: boolean, targetChannelId?: string, targetColonyId?: string) => void;
  onStartDM?: (member: ColonyMember) => void;
  setActiveColonyId?: (colonyId: string) => void;
  setActiveChannelId?: (chId: string) => void;
  setSelectedActivityAppId?: (id: string | null) => void;
  setIsActivityOpen?: (open: boolean) => void;
  setStandaloneApp: (app: VoiceAppDefinition | null) => void;
  setSelectedAppForLaunch: (app: VoiceAppDefinition | null) => void;
  setIsLaunchDialogOpen: (open: boolean) => void;
  trackRecentApp: (appId: string) => void;
}

export function useAppLaunch({
  appList,
  currentUser,
  requireAuth,
  socket,
  channels,
  activeCallChannelId,
  onLaunchActivity,
  onStartDM,
  setActiveColonyId,
  setActiveChannelId,
  setSelectedActivityAppId,
  setIsActivityOpen,
  setStandaloneApp,
  setSelectedAppForLaunch,
  setIsLaunchDialogOpen,
  trackRecentApp,
}: UseAppLaunchParams) {
  const { t } = useTranslation();

  const handleLaunchStandalone = (appOrId: VoiceAppDefinition | string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleLaunchStandalone(appOrId),
        t('Buka Aktivitas'),
        t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
      );
      return;
    }
    const app = typeof appOrId === 'string'
      ? appList.find((a) => a.id === appOrId) || ANTICEIL_APPS.find((a) => a.id === appOrId) || null
      : appOrId;
    if (app) {
      if (app.voiceOnly && !app.supportsStandalone) {
        handleOpenSendToChannel(app);
        return;
      }
      trackRecentApp(app.id);
      const isFloatingAi = resolveAtlasCopilotAlias(app.id).canonicalId === 'atlas-copilot';
      if (activeCallChannelId && socket && !isFloatingAi) {
        socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: {},
        });
      }
      setStandaloneApp(app);
      setSelectedActivityAppId?.(app.id);
      setIsActivityOpen?.(true);
      const url = new URL(window.location.href);
      url.searchParams.set('activity', app.id);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const handleOpenSendToChannel = (app: VoiceAppDefinition) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenSendToChannel(app),
        t('Kirim ke Saluran'),
        t('Masuk ke Anticeil untuk meluncurkan aktivitas ke saluran.'),
      );
      return;
    }
    if (app.voiceOnly && activeCallChannelId) {
      const activeVoiceCh = channels.find(
        (c) => c.id === activeCallChannelId && c.type === 'voice',
      );
      if (activeVoiceCh) {
        trackRecentApp(app.id);
        setStandaloneApp(null);
        onLaunchActivity(app.id, false, activeVoiceCh.id, activeVoiceCh.colonyId);
        return;
      }
    }
    setSelectedAppForLaunch(app);
    setIsLaunchDialogOpen(true);
  };

  const handleConfirmLaunch = (options: {
    targetType: 'dm' | 'server';
    colonyId?: string;
    channelId: string;
    targetName: string;
    appId: string;
    member?: ColonyMember;
  }) => {
    trackRecentApp(options.appId);
    setStandaloneApp(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('activity');
    window.history.replaceState(null, '', url.toString());

    if (options.targetType === 'server') {
      if (options.colonyId && setActiveColonyId) {
        setActiveColonyId(options.colonyId);
      }
      if (options.channelId && setActiveChannelId) {
        setActiveChannelId(options.channelId);
      }
      onLaunchActivity(options.appId, false, options.channelId, options.colonyId);
    } else {
      if (options.member && onStartDM) {
        onStartDM(options.member);
      } else {
        if (setActiveColonyId) setActiveColonyId('anticeil');
        if (options.channelId && setActiveChannelId) {
          setActiveChannelId(options.channelId);
        }
      }
      onLaunchActivity(options.appId, false, options.channelId, 'anticeil');
    }
  };

  return { handleLaunchStandalone, handleOpenSendToChannel, handleConfirmLaunch };
}
