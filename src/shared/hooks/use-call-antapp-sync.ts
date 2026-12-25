import React, { useEffect } from 'react';
import { toast } from 'sonner';
import { translate as t } from '@/core/i18n/index';

interface UseCallAntAppSyncOptions {
  socket: any;
  channelId: string;
  colonyId?: string;
  activeAppIdRef: React.MutableRefObject<string | null>;
  currentActiveAppRef: React.MutableRefObject<any>;
  setActiveAppId: (appId: string | null) => void;
  onToggleAntApp?: (open: boolean) => void;
  onAntAppChange?: (appId: string | null) => void;
  currentUserId?: string;
  participantsCount: number;
}

export function useCallAntAppSync({
  socket,
  channelId,
  colonyId,
  activeAppIdRef,
  currentActiveAppRef,
  setActiveAppId,
  onToggleAntApp,
  onAntAppChange,
  currentUserId,
  participantsCount,
}: UseCallAntAppSyncOptions) {
  useEffect(() => {
    if (!socket) return;
    const handleAntAppEvent = (data: {
      fromSocketId?: string;
      channelId?: string;
      fromUserId?: string;
      action: string;
      payload?: any;
    }) => {
      if (!data) return;
      if (data.channelId && data.channelId !== channelId) return;
      if (data.action === 'ACTIVITY_JOIN_DENIED') {
        toast.warning(
          data.payload?.reason ||
            t('Pengaturan Privasi Aktivitas host tidak mengizinkan bergabung langsung.'),
        );
        return;
      }
      if (data.action === 'ACTIVITY_LAUNCH' || data.action === 'START_ANTAPP') {
        const { appId, appName, isSync, hostUserId, joinPolicy } = data.payload || {};
        if (appId) {
          const isHost = hostUserId && currentUserId && String(hostUserId) === String(currentUserId);
          if (!isHost && joinPolicy?.shareMyAntApp === false) {
            return;
          }
          const isLocal =
            (data.fromSocketId && data.fromSocketId === socket.id) ||
            (data.fromUserId && data.fromUserId === currentUserId);
          const isPersonalFloatingAi =
            appId === 'interview-copilot' ||
            appId === 'atlas-interview' ||
            appId === 'atlas-live-dub';
          if (!isLocal && isPersonalFloatingAi) {
            return;
          }
          const isDifferentApp = appId !== activeAppIdRef.current;
          setActiveAppId(appId);
          onToggleAntApp?.(true);
          onAntAppChange?.(appId);

          if (!isLocal && !isSync && isDifferentApp) {
            toast.info(t('{{app}} aktif di panggung panggilan!', { app: appName || appId }), {
              id: `antapp-active-${channelId}`,
            });
          }
        }
      } else if (data.action === 'ACTIVITY_STOP') {
        const wasActive = !!activeAppIdRef.current;
        setActiveAppId(null);
        onToggleAntApp?.(false);
        onAntAppChange?.(null);
        if (typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          if (url.searchParams.has('antapp')) {
            url.searchParams.delete('antapp');
            window.history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
          }
        }
        if (wasActive) {
          toast.info(t('Aktivitas dihentikan'), {
            id: `antapp-stop-${channelId}`,
          });
        }
      } else if (data.action === 'ACTIVITY_QUERY' || data.action === 'QUERY_ACTIVE_ACTIVITY') {
        if (activeAppIdRef.current) {
          socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
            channelId,
            action: 'ACTIVITY_LAUNCH',
            payload: {
              appId: activeAppIdRef.current,
              appName: currentActiveAppRef.current?.title || activeAppIdRef.current,
              colonyId,
              hostUserId: currentUserId,
              isSync: true,
            },
          });
        }
      }
    };

    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleAntAppEvent);

    socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId,
      action: 'ACTIVITY_QUERY',
    });

    return () => {
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleAntAppEvent);
    };
  }, [socket, channelId, colonyId, onToggleAntApp, onAntAppChange, currentUserId]);

  useEffect(() => {
    if (activeAppIdRef.current && socket && participantsCount > 0) {
      socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
        channelId,
        action: 'ACTIVITY_LAUNCH',
        payload: {
          appId: activeAppIdRef.current,
          appName: currentActiveAppRef.current?.title || activeAppIdRef.current,
          colonyId,
          hostUserId: currentUserId,
          isSync: true,
        },
      });
    }
  }, [participantsCount, socket, channelId, colonyId, currentUserId]);
}
