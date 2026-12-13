import { NATIVE_APPS } from '@/shared/contracts/ant-apps/native-apps-registry';
import type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';

export function useChatHomeLaunch({
  currentUser,
  requireAuth,
  t,
  activeCallChannelId,
  socket,
  setActiveCallChannelId,
  setIsCallPiP,
  setActiveColonyId,
  setActiveChannelId,
  setHomeView,
  setSelectedActivityAppId,
  setIsActivityOpen,
}: ChatHomeViewsProps) {
  const handleLaunchStandalone = (rawAppId: string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleLaunchStandalone(rawAppId),
        t('Buka Aktivitas'),
        t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
      );
      return;
    }

    const appId =
      rawAppId === 'jamspace-whiteboard'
        ? 'whiteboard'
        : rawAppId === 'anticeil-chess'
          ? 'chess'
          : rawAppId === 'share-screen'
            ? 'screenshare'
            : rawAppId === 'platform' || rawAppId === 'anticeil-platform' || rawAppId === 'flow'
                ? 'anticeil-flow'
                : rawAppId === 'youtube'
                  ? 'watch-together'
                  : rawAppId;

    if (activeCallChannelId) {
      if (socket) {
        socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: {},
        });
      }
      setIsCallPiP?.(true);
    } else {
      setActiveCallChannelId?.(null);
    }

    // Clear active channel to guarantee isAppsView evaluates to true (!activeChannel)
    setActiveColonyId('anticeil');
    setActiveChannelId('');
    setHomeView?.('apps');

    const isVoiceOnlyApp = NATIVE_APPS.some(
      (a) => a.id === appId && a.voiceOnly && !a.supportsStandalone,
    );
    if (isVoiceOnlyApp) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('anticeil_launch_standalone', { detail: { appId } }),
        );
      }
      return;
    }

    setSelectedActivityAppId?.(appId);
    setIsActivityOpen?.(true);

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('activity', appId);
      window.history.replaceState(null, '', url.toString());
      window.dispatchEvent(
        new CustomEvent('anticeil_launch_standalone', { detail: { appId } }),
      );
    }
  };

  return handleLaunchStandalone;
}
