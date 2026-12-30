import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Sparkles, Terminal } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { ColonyChannel, Colony } from '@/core/types';
import { getAntApp } from '@/shared/contracts/ant-apps/ant-apps-registry';
import { useTranslation } from '@/core/i18n/index';

interface ActivitySocket {
  emit: (event: string, data: unknown) => void;
  on: (event: string, cb: (data: any) => void) => void;
  off: (event: string, cb: (data: any) => void) => void;
}

export interface InstalledAntAppStageProps {
  appId: string;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  socket?: unknown;
  currentUserName?: string;
  currentUser?: unknown;
  participants?: unknown[];
}

export function InstalledAntAppStage({
  appId,
  channel,
  activeColony,
  socket,
  currentUserName,
  currentUser,
  participants = [],
}: InstalledAntAppStageProps) {
  const { t } = useTranslation();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const installedApp = activeColony?.installedAntApps?.find((a) => a.id === appId);
  const appTitle = installedApp?.name || appId;

  const customApp = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('anticeil_my_custom_apps') || '[]');
      return saved.find((a: any) => a.id === appId);
    } catch {
      return null;
    }
  })();

  const launchUrl =
    (installedApp as { launchUrl?: string } | undefined)?.launchUrl ||
    customApp?.launchUrl ||
    getAntApp(appId)?.launchUrl;

  const targetOrigin = useMemo(() => {
    if (!launchUrl || typeof window === 'undefined') return null;
    try {
      return new URL(launchUrl, window.location.href).origin;
    } catch {
      return null;
    }
  }, [launchUrl]);

  const contextPayload = useMemo(() => {
    const userObj = (currentUser && typeof currentUser === 'object' ? currentUser : {}) as Record<string, unknown>;
    return {
      appId,
      channelId: channel.id,
      channelName: channel.name,
      colonyId: activeColony?.id ?? null,
      colonyName: activeColony?.name ?? null,
      currentUser: {
        id: (userObj.id as string) || null,
        name:
          (userObj.displayName as string) ||
          (userObj.name as string) ||
          currentUserName ||
          'Player',
        avatar: (userObj.avatarUrl as string) || (userObj.avatar as string) || null,
      },
      participants: Array.isArray(participants) ? participants : [],
    };
  }, [appId, channel.id, channel.name, activeColony?.id, activeColony?.name, currentUser, currentUserName, participants]);

  const postContextToIframe = useCallback(() => {
    if (!targetOrigin) return;
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'anticeil:activity:context', payload: contextPayload },
      targetOrigin,
    );
  }, [contextPayload, targetOrigin]);

  useEffect(() => {
    postContextToIframe();
  }, [postContextToIframe]);

  useEffect(() => {
    if (!launchUrl || !targetOrigin) return;
    const sock = socket as ActivitySocket | undefined;

    const handleWindowMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      if (event.origin !== targetOrigin) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'anticeil:activity:ready') {
        postContextToIframe();
        return;
      }

      if (data.type === 'anticeil:activity:emit' && sock?.emit) {
        sock.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: channel.id,
          appId,
          action: typeof data.action === 'string' ? data.action : 'CUSTOM_EVENT',
          payload: data.payload ?? {},
        });
      }
    };

    const handleRemoteEvent = (data: any) => {
      if (!data || data.appId !== appId) return;
      if (data.channelId && data.channelId !== channel.id) return;
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: 'anticeil:activity:event',
          action: data.action,
          payload: data.payload,
          senderId: data.senderId ?? null,
        },
        targetOrigin,
      );
    };

    window.addEventListener('message', handleWindowMessage);
    sock?.on?.('COMMUNITY_CALL_ACTIVITY_EVENT', handleRemoteEvent);

    return () => {
      window.removeEventListener('message', handleWindowMessage);
      sock?.off?.('COMMUNITY_CALL_ACTIVITY_EVENT', handleRemoteEvent);
    };
  }, [launchUrl, targetOrigin, socket, channel.id, appId, postContextToIframe]);

  if (launchUrl) {
    return (
      <div className="w-full h-full flex flex-col bg-background text-foreground select-none overflow-hidden relative rounded-none border-0">
        <iframe
          ref={iframeRef}
          src={launchUrl}
          title={customApp?.title || appTitle}
          onLoad={postContextToIframe}
          className="w-full h-full border-0 bg-background"
          allow="camera; microphone; display-capture; autoplay; clipboard-write; encrypted-media; fullscreen"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
        />
      </div>
    );
  }

  return (
    <ScrollArea className="w-full h-full bg-background text-foreground select-none rounded-none border-0">
      <div className="flex flex-col p-4 sm:p-6">
        <div className="flex items-center justify-between pb-4 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-md">
              <Sparkles className="size-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-foreground capitalize">{appTitle}</h2>
                <Badge variant="outline" className="text-xss bg-primary/10 text-primary border-primary/30">
                  {t('COLONY APP')}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {t('Aplikasi internal terpasang di koloni {{colony}}', { colony: activeColony?.name || 'Anticeil' })}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center text-center py-14 gap-3">
          <div className="size-16 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground text-2xl">
            {installedApp?.icon || <Terminal className="size-8" />}
          </div>
          <h3 className="text-lg font-bold text-foreground">{appTitle}</h3>
          <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
            {installedApp?.description
              ? t(installedApp.description)
              : t('Aplikasi ini belum memiliki panggung interaktif di #{{channel}}.', { channel: channel.name })}
          </p>
          <p className="text-2xs text-muted-foreground/80 max-w-md leading-relaxed">
            {t('Saat ini aplikasi hanya mendukung pengelolaan izin dan perintah slash. Tampilan panggung khusus belum tersedia.')}
          </p>
          {participants.length > 0 && (
            <p className="text-2xs text-muted-foreground">
              {t('{{count}} peserta di saluran ini', { count: participants.length })}
            </p>
          )}
          {installedApp?.slashCommands && installedApp.slashCommands.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-md">
              {installedApp.slashCommands.slice(0, 6).map((cmd) => (
                <span
                  key={cmd}
                  className="px-2 py-0.5 rounded-md bg-muted/60 border border-border text-2xs font-mono text-muted-foreground"
                >
                  {cmd}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </ScrollArea>
  );
}
