import { Sparkles, Terminal } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { ColonyChannel, Colony } from '@/features/chat/domain/entities/chat-types';
import { useTranslation } from '@/core/i18n/index';

export interface ColonyAppStageProps {
  appId: string;
  channel: ColonyChannel;
  activeColony?: Colony | null;
  socket?: unknown;
  currentUserName?: string;
  currentUser?: unknown;
  participants?: unknown[];
}

export function ColonyAppStage({
  appId,
  channel,
  activeColony,
  participants = [],
}: ColonyAppStageProps) {
  const { t } = useTranslation();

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
        <div className="flex items-center justify-between pb-4 border-b border-border/60 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary shadow-md">
              <Sparkles className="w-5 h-5" />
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
          <div className="w-16 h-16 rounded-2xl bg-muted/60 border border-border flex items-center justify-center text-muted-foreground text-2xl">
            {installedApp?.icon || <Terminal className="w-8 h-8" />}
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
