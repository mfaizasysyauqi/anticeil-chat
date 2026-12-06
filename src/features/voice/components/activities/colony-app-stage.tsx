import React, { useState, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import {
  Sparkles,
  Bot,
  Terminal,
  Play,
  RotateCcw,
  Users,
  CheckCircle,
  ExternalLink,
  Flame,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { ColonyChannel, Colony } from '@/chat/chat-types';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';

export interface ColonyAppStageProps {
  appId: string;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  socket: Socket | null;
  currentUserName?: string;
  currentUser?: any;
  participants?: any[];
}

export function ColonyAppStage({
  appId,
  channel,
  activeColony,
  socket,
  currentUserName = 'Pemain',
  currentUser,
  participants = [],
}: ColonyAppStageProps) {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<string[]>(() => [
    t('[SYS] Aktivitas {{app}} diinisialisasi di saluran suara #{{channel}}', { app: appId, channel: channel.name }),
    t('[NET] WebRTC audio stream disinkronkan dengan panggung aktivitas'),
    t('[INFO] Semua peserta channel otomatis terhubung ke sesi live'),
  ]);
  const [activeMembers, setActiveMembers] = useState<string[]>([currentUserName]);

  // Shared live interaction state synced via socket
  const [interactionCount, setInteractionCount] = useState(0);

  const installedApp = activeColony?.installedApps?.find((a) => a.id === appId);
  const appTitle = installedApp?.name || appId;

  const customApp = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem('anticeil_my_custom_apps') || '[]');
      return saved.find((a: any) => a.id === appId);
    } catch {
      return null;
    }
  })();

  useEffect(() => {
    if (!socket) return;

    const handleColonyAppEvent = (data: {
      channelId?: string;
      action: string;
      payload?: any;
    }) => {
      if (!data || data.channelId !== channel.id) return;

      if (data.action === 'COLONY_APP_INTERACT') {
        const { senderName, count, logMsg } = data.payload || {};
        if (logMsg) {
          setLogs((prev) => [...prev.slice(-15), `[${senderName || t('Pemain')}] ${logMsg}`]);
        }
        if (typeof count === 'number') setInteractionCount(count);
      }
    };

    socket.on('COMMUNITY_CALL_ACTIVITY_EVENT', handleColonyAppEvent);
    return () => {
      socket.off('COMMUNITY_CALL_ACTIVITY_EVENT', handleColonyAppEvent);
    };
  }, [socket, channel.id]);

  const handleActionClick = (actionName: string) => {
    const nextCount = interactionCount + 1;
    setInteractionCount(nextCount);
    const msg =
      actionName === 'ping'
        ? t('Mengirim sinyal sinkronisasi sesi')
        : t('Menjalankan perintah {{action}} (#{{count}})', { action: actionName, count: nextCount });
    setLogs((prev) => [...prev.slice(-15), `[${currentUserName}] ${msg}`]);
    toast.success(`${msg}`);

    socket?.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
      channelId: channel.id,
      action: 'COLONY_APP_INTERACT',
      payload: {
        senderName: currentUserName,
        actionType: actionName,
        count: nextCount,
        logMsg: msg,
      },
    });
  };

  if (customApp?.launchUrl) {
    return (
      <div className="w-full h-full flex flex-col bg-background text-foreground select-none overflow-hidden relative rounded-none border-0">
        <iframe
          src={customApp.launchUrl}
          title={customApp.title || appTitle}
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
      {/* Top Banner */}
      <div className="flex items-center justify-between pb-4 border-b border-border/60 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground capitalize">{appTitle}</h2>
              <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30">
                {t('COLONY APP')}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('Aplikasi interaktif terhubung di server {{colony}}', { colony: activeColony?.name || 'Anticeil' })}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-bold">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>{t('Terhubung Realtime')}</span>
          </div>
        </div>
      </div>

      {/* Main Interactive Stage Area */}
      <div className="flex-1 flex flex-col md:flex-row gap-6 my-4 min-h-0 items-center justify-center">
        {/* Interactive App Stage Card */}
        <div className="flex-1 max-w-[560px] w-full p-6 rounded-2xl bg-card border border-border flex flex-col items-center justify-center text-center shadow-sm relative overflow-hidden">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary mb-4 shadow-md text-2xl">
            {installedApp?.icon || <Sparkles className="w-8 h-8" />}
          </div>

          <h3 className="text-lg font-bold text-foreground mb-1">{appTitle}</h3>
          <p className="text-xs text-muted-foreground max-w-[380px] mb-5">
            {installedApp?.description ? t(installedApp.description) :
              t('Sesi kolaboratif {{app}} aktif di saluran suara #{{channel}}.', { app: appTitle, channel: channel.name })}
          </p>

          <div className="flex items-center gap-4 mb-5">
            <div className="px-4 py-2 rounded-xl bg-muted/60 border border-border text-center">
              <p className="text-[10px] font-bold text-muted-foreground uppercase">{t('Peserta Aktif')}</p>
              <p className="text-lg font-black text-foreground">
                {Math.max(activeMembers.length, participants.length || 1)}
              </p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-muted/60 border border-border text-center">
              <p className="text-[10px] font-bold text-muted-foreground uppercase">{t('Aksi Tersinkron')}</p>
              <p className="text-lg font-black text-primary">{interactionCount}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {(installedApp?.slashCommands && installedApp.slashCommands.length > 0
              ? installedApp.slashCommands.slice(0, 3)
              : ['/sync']
            ).map((cmd) => (
              <Button
                key={cmd}
                onClick={() => handleActionClick(cmd === '/sync' ? 'ping' : cmd)}
                className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{cmd === '/sync' ? t('Kirim Sinyal Sinkronisasi') : cmd}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Live Activity Console Log */}
        <div className="w-full md:w-[280px] bg-card border border-border rounded-2xl p-4 flex flex-col h-[320px] shadow-xs">
          <div className="flex items-center gap-2 mb-2 pb-2 border-b border-border/60">
            <Terminal className="w-4 h-4 text-primary" />
            <span className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('Aktivitas Sesi')}
            </span>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            <div className="space-y-1.5 font-mono text-[11px] text-muted-foreground p-1">
              {logs.map((log, i) => (
                <div key={i} className="leading-relaxed break-words">
                  {log}
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>
      </div>
    </ScrollArea>
  );
}
