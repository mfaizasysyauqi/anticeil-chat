import { useTranslation } from '@/core/i18n/index';
import { resolveInterviewCopilotAlias, ANT_APPS, type AntAppDefinition } from '@/shared/contracts/voice/voice-ant-apps';
import type { ColonyChannel, ColonyMember } from '@/core/types';

export interface UseAppLaunchParams {
  appList: AntAppDefinition[];
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  socket?: any;
  channels: ColonyChannel[];
  activeCallChannelId?: string | null;
  onLaunchAntApp: (appId: string, fromChat?: boolean, targetChannelId?: string, targetColonyId?: string) => void;
  onStartDM?: (member: ColonyMember) => void;
  setActiveColonyId?: (colonyId: string) => void;
  setActiveChannelId?: (chId: string) => void;
  setSelectedAntAppId?: (id: string | null) => void;
  setIsAntAppOpen?: (open: boolean) => void;
  setStandaloneApp: (app: AntAppDefinition | null) => void;
  setSelectedAppForLaunch: (app: AntAppDefinition | null) => void;
  setIsLaunchDialogOpen: (open: boolean) => void;
  trackRecentApp: (appId: string) => void;
}

export function useAntAppLaunch({
  appList,
  currentUser,
  requireAuth,
  socket,
  channels,
  activeCallChannelId,
  onLaunchAntApp,
  onStartDM,
  setActiveColonyId,
  setActiveChannelId,
  setSelectedAntAppId,
  setIsAntAppOpen,
  setStandaloneApp,
  setSelectedAppForLaunch,
  setIsLaunchDialogOpen,
  trackRecentApp,
}: UseAppLaunchParams) {
  const { t } = useTranslation();

  const handleLaunchStandalone = (appOrId: AntAppDefinition | string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleLaunchStandalone(appOrId),
        t('Buka Aktivitas'),
        t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
      );
      return;
    }
    const app = typeof appOrId === 'string'
      ? appList.find((a) => a.id === appOrId) || ANT_APPS.find((a) => a.id === appOrId) || null
      : appOrId;
    if (app) {
      if (app.voiceOnly && !app.supportsStandalone) {
        handleOpenSendToChannel(app);
        return;
      }
      trackRecentApp(app.id);
      const isFloatingAi = resolveInterviewCopilotAlias(app.id).canonicalId === 'interview-copilot';
      if (activeCallChannelId && socket && !isFloatingAi) {
        socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: {},
        });
      }
      setStandaloneApp(app);
      setSelectedAntAppId?.(app.id);
      setIsAntAppOpen?.(true);
      const url = new URL(window.location.href);
      url.searchParams.set('antapp', app.id);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const handleOpenSendToChannel = (app: AntAppDefinition) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenSendToChannel(app),
        t('Kirim ke Saluran'),
        t('Masuk ke Anticeil untuk meluncurkan aktivitas ke saluran.'),
      );
      return;
    }
    if (app.voiceOnly && !app.supportsStandalone && activeCallChannelId) {
      const activeVoiceCh = channels.find(
        (c) => c.id === activeCallChannelId && c.type === 'voice',
      );
      if (activeVoiceCh) {
        trackRecentApp(app.id);
        setStandaloneApp(null);
        onLaunchAntApp(app.id, false, activeVoiceCh.id, activeVoiceCh.colonyId);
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
    url.searchParams.delete('antapp');
    window.history.replaceState(null, '', url.toString());

    if (options.targetType === 'server') {
      if (options.colonyId && setActiveColonyId) {
        setActiveColonyId(options.colonyId);
      }
      if (options.channelId && setActiveChannelId) {
        setActiveChannelId(options.channelId);
      }
      onLaunchAntApp(options.appId, false, options.channelId, options.colonyId);
    } else {
      if (options.member && onStartDM) {
        onStartDM(options.member);
      } else {
        if (setActiveColonyId) setActiveColonyId('anticeil');
        if (options.channelId && setActiveChannelId) {
          setActiveChannelId(options.channelId);
        }
      }
      onLaunchAntApp(options.appId, false, options.channelId, 'anticeil');
    }
  };

  return { handleLaunchStandalone, handleOpenSendToChannel, handleConfirmLaunch };
}
