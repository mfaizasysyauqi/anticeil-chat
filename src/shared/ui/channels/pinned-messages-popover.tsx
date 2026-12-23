import { Pin, X, CornerDownRight, Sparkles } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Button } from '@/shared/ui/button';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { ColonyMessage } from '@/core/types';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

export interface PinnedMessagesPopoverProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  pinnedMessages: ColonyMessage[];
  onJumpToMessage: (id: string) => void;
  onTogglePin: (id: string) => void;
}

export interface PinnedMessagesPanelProps {
  pinnedMessages: ColonyMessage[];
  onJumpToMessage: (id: string) => void;
  onTogglePin: (id: string) => void;
  onClose: () => void;
}

export function PinnedMessagesPopover({
  isOpen,
  onOpenChange,
  ...panelProps
}: PinnedMessagesPopoverProps) {
  const { t } = useTranslation();

  return (
    <Popover open={isOpen} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            'size-8 transition-colors cursor-pointer relative',
            panelProps.pinnedMessages.length > 0
              ? 'text-sidebar-primary font-semibold'
              : isOpen
                ? 'text-foreground bg-accent'
                : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
          )}
          title={t('Pesan Tersemat')}
        >
          <Pin className="size-4" />
          {panelProps.pinnedMessages.length > 0 && (
            <span className="absolute top-1 right-1 size-2 rounded-full bg-sidebar-primary ring-1 ring-card animate-pulse" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="w-[420px] max-w-[95vw] p-0 bg-card border border-border/80 text-foreground shadow-2xl rounded-2xl select-none z-50 flex flex-col overflow-hidden"
      >
        <PinnedMessagesPanel {...panelProps} onClose={() => onOpenChange(false)} />
      </PopoverContent>
    </Popover>
  );
}

export function PinnedMessagesPanel({
  pinnedMessages,
  onJumpToMessage,
  onTogglePin,
  onClose,
}: PinnedMessagesPanelProps) {
  const { t } = useTranslation();

  return (
    <div className="flex max-h-[min(560px,calc(100svh-6rem))] min-h-0 flex-1 flex-col overflow-hidden">
      <div className="p-3.5 pr-10 border-b border-border/50 flex items-center justify-between bg-muted/30">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-sidebar-primary/15 text-sidebar-primary">
            <Pin className="size-3.5" />
          </div>
          <span className="font-bold text-foreground text-xs">{t('Pesan Tersemat')}</span>
        </div>
        {pinnedMessages.length > 0 && (
          <span className="text-xss bg-sidebar-primary/10 text-sidebar-primary font-bold px-2 py-0.5 rounded-full border border-sidebar-primary/20">
            {pinnedMessages.length} {t('tersemat')}
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col">
        {pinnedMessages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="relative size-20 rounded-2xl bg-secondary/50 border border-border/60 flex items-center justify-center shadow-inner">
              <Pin className="size-8 text-muted-foreground/40 rotate-12" />
            </div>

            <div className="space-y-1 max-w-xs">
              <p className="text-xs font-bold text-foreground">
                {t('Belum ada pesan yang disematkan')}
              </p>
              <p className="text-2xs text-muted-foreground leading-relaxed">
                {t('Sematkan pesan penting agar mudah ditemukan oleh semua anggota saluran ini.')}
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3 space-y-2.5">
            {pinnedMessages.map((pMsg) => (
              <div
                key={pMsg.id}
                className="p-3 rounded-xl bg-secondary/40 border border-border/60 hover:border-sidebar-primary/40 transition-all flex flex-col gap-2 group"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <CommunityAvatar name={pMsg.senderName} imageUrl={pMsg.senderAvatar} size={24} />
                    <DisplayNameText
                      name={pMsg.senderName}
                      userId={pMsg.senderId}
                      className="text-xs font-bold text-foreground truncate"
                    />
                    <span className="text-xss text-muted-foreground shrink-0">
                      {dayjs(pMsg.pinnedAt || pMsg.createdAt).fromNow()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                    <Button
                      type="button"
                      size="sm"
                      variant="teal"
                      onClick={() => {
                        onJumpToMessage(pMsg.id);
                        onClose();
                      }}
                      className="h-6 px-2.5 text-xss font-bold rounded-lg cursor-pointer flex items-center gap-1 shadow-xs"
                    >
                      <CornerDownRight className="size-3" />
                      <span>{t('Lompat')}</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => onTogglePin(pMsg.id)}
                      className="size-6 p-0 hover:bg-destructive/15 text-muted-foreground hover:text-destructive rounded-lg transition-colors cursor-pointer"
                      title={t('Lepas Sematan (Unpin)')}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <p className="text-xs text-foreground/90 line-clamp-3 leading-relaxed whitespace-pre-wrap bg-background/40 p-2 rounded-lg border border-border/40">
                  {pMsg.content}
                </p>

                {pMsg.pinnedBy && (
                  <div className="text-xss text-muted-foreground italic flex items-center gap-1">
                    <span>{t('Disematkan oleh')}</span>
                    <span className="font-semibold text-foreground">{pMsg.pinnedBy}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="p-3 bg-secondary/20 border-t border-border/50 mt-auto flex items-center gap-2 text-2xs text-muted-foreground">
          <Sparkles className="size-3.5 text-sidebar-primary shrink-0" />
          <span>
            {t('Tips: Anggota dengan izin moderasi dapat menyematkan pesan langsung dari menu aksi.')}
          </span>
        </div>
      </div>
    </div>
  );
}
