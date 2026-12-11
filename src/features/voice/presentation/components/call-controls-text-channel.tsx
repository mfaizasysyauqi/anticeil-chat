import { MessageSquare, ChevronDown, LogOut, ExternalLink, Maximize } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/shared/ui/tooltip';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';

export interface CallControlsTextChannelProps {
  participants?: Array<{
    socketId: string;
    userName: string;
    userAvatar?: string | null;
    isSpeaking?: boolean;
  }>;
  currentUser?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    imageUrl?: string | null;
  } | null | undefined;
  currentUserName?: string;
  isSpeakingLocal?: boolean;
  isChatOpen?: boolean;
  onToggleChat?: () => void;
  onTogglePiP: () => void;
  onEndCall: () => void;
  onToggleFullscreen: () => void;
}

export function CallControlsTextChannel({
  participants,
  currentUser,
  currentUserName,
  isSpeakingLocal = false,
  isChatOpen = false,
  onToggleChat,
  onTogglePiP,
  onEndCall,
  onToggleFullscreen,
}: CallControlsTextChannelProps) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        'h-16 shrink-0 w-full grid grid-cols-[auto_1fr_auto] sm:grid-cols-[1fr_auto_1fr] items-center bg-background select-none z-20',
        CHANNEL_HORIZONTAL_PADDING,
      )}
    >
      <div className="flex items-center justify-start gap-1.5">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="cursor-pointer inline-flex shrink-0">
                <CommunityAvatar
                  name={currentUserName || t('You')}
                  imageUrl={currentUser?.imageUrl}
                  size={36}
                  showStatus={false}
                  className={cn(
                    'shrink-0 aspect-square rounded-full transition-all',
                    isSpeakingLocal && 'ring-2 ring-success ring-offset-2 ring-offset-background',
                  )}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {currentUserName || t('You')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        {participants?.map((p) => (
          <TooltipProvider key={p.socketId} delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="cursor-pointer inline-flex shrink-0">
                  <CommunityAvatar
                    name={p.userName}
                    imageUrl={p.userAvatar}
                    size={36}
                    showStatus={false}
                    className={cn(
                      'shrink-0 aspect-square rounded-full transition-all',
                      p.isSpeaking && 'ring-2 ring-success ring-offset-2 ring-offset-background',
                    )}
                  />
                </div>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {p.userName}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ))}
      </div>

      <div className="flex items-center justify-center gap-1.5 sm:gap-2">
        <div className="h-11 bg-card rounded-xl flex items-center px-1.5 gap-1 border border-border/60 shadow-md shrink-0">
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onToggleChat || onTogglePiP}
                  className={cn(
                    'h-9 w-9 rounded-lg transition-colors flex items-center justify-center cursor-pointer active:scale-95',
                    isChatOpen
                      ? 'bg-primary text-primary-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/80',
                  )}
                  title={isChatOpen ? t('Sembunyikan Obrolan') : t('Buka Obrolan')}
                >
                  <MessageSquare className="w-5 h-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {isChatOpen ? t('Sembunyikan Obrolan') : t('Tampilkan Obrolan')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onTogglePiP}
                  className="h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
                  title={t('Perkecil Aktivitas')}
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-semibold">
                {t('Perkecil Aktivitas')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onEndCall}
                  className="h-9 px-3 rounded-lg bg-destructive-solid hover:bg-destructive-solid/90 text-destructive-foreground flex items-center justify-center transition-all cursor-pointer shadow-xs active:scale-95 ml-0.5"
                  title={t('Tinggalkan Aktivitas')}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs font-bold text-destructive">
                {t('Tinggalkan Aktivitas')}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <div className="flex items-center justify-end gap-1 sm:gap-1.5">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onTogglePiP}
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                title={t('Popout (Picture-in-Picture)')}
              >
                <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {t('Popout (Picture-in-Picture)')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleFullscreen}
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                title={t('Layar Penuh')}
              >
                <Maximize className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="text-xs font-semibold">
              {t('Layar Penuh')}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
