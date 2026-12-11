import { AtSign, Heart, UserCheck, Sparkles, Video, Gamepad2, MessageSquare, CheckCheck, Check, Trash2, ArrowRight } from 'lucide-react';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Button } from '@/shared/ui/button';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { NotificationItem } from '@/features/notifications/index';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

dayjs.extend(relativeTime);

function getActionIcon(type: NotificationItem['type']) {
  switch (type) {
    case 'mention':
      return <AtSign className="w-3.5 h-3.5 text-info-text" />;
    case 'reaction':
      return <Heart className="w-3.5 h-3.5 text-destructive-text" />;
    case 'friend_online':
      return <UserCheck className="w-3.5 h-3.5 text-success-text" />;
    case 'friend_profile_update':
    case 'friend_anniversary':
      return <Sparkles className="w-3.5 h-3.5 text-warning-text" />;
    case 'stream_started':
      return <Video className="w-3.5 h-3.5 text-accent-purple-text" />;
    case 'activity':
      return <Gamepad2 className="w-3.5 h-3.5 text-success-text" />;
    case 'reply':
      return <MessageSquare className="w-3.5 h-3.5 text-accent-purple-text" />;
    default:
      return <MessageSquare className="w-3.5 h-3.5 text-primary" />;
  }
}

export interface InboxUnreadTabProps {
  unreadItems: NotificationItem[];
  onItemJump: (item: any) => void;
  onMarkRead: (id: string) => void;
  onDelete: (id: string) => void;
}

export function InboxUnreadTab({ unreadItems, onItemJump, onMarkRead, onDelete }: InboxUnreadTabProps) {
  const { t } = useTranslation();
  return (
    <ScrollArea className="flex-1 h-full">
      {unreadItems.length === 0 ? (
        <div className="py-16 px-4 flex flex-col items-center justify-center text-center">
          <div className="size-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-3 shadow-2xs">
            <CheckCheck className="w-6 h-6 stroke-[2]" />
          </div>
          <h3 className="text-sm font-bold text-foreground">{t('Semuanya Bersih')}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
            {t('Anda telah membaca semua pesan dan notifikasi terbaru.')}
          </p>
        </div>
      ) : (
        <div className="p-2 space-y-1.5">
          {unreadItems.map((n) => (
            <div
              key={n.id}
              onClick={() => onItemJump(n)}
              className="group p-3 rounded-xl bg-card hover:bg-muted/40 border border-border/50 hover:border-primary/40 transition-all cursor-pointer flex items-start gap-3 relative shadow-2xs"
            >
              <div className="relative shrink-0">
                <CommunityAvatar
                  name={n.actorName}
                  imageUrl={n.actorAvatar}
                  size={36}
                  variant="squircle"
                  className="rounded-[10px]"
                />
                <div className="absolute -bottom-1 -right-1 size-4 rounded-full bg-background flex items-center justify-center border border-border">
                  {getActionIcon(n.type)}
                </div>
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <DisplayNameText name={n.actorName} userId={n.actorId} className="text-xs font-bold text-foreground truncate" />
                  <span className="text-xss text-muted-foreground whitespace-nowrap">
                    {dayjs(n.createdAt).fromNow()}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xss text-primary font-medium mt-0.5">
                  <span className="truncate">{n.hubName || t('Colony')}</span>
                  <span>•</span>
                  <span className="truncate">#{n.channelName || 'general'}</span>
                </div>

                <p className="text-xs text-foreground/90 mt-1 line-clamp-2 leading-relaxed">
                  {n.summary || n.title}
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-1 self-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="icon-xs"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkRead(n.id);
                  }}
                  className="h-7 w-7 text-muted-foreground hover:text-success-text cursor-pointer"
                  title={t('Tandai Dibaca')}
                >
                  <Check className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(n.id);
                  }}
                  className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                  title={t('Hapus Notifikasi')}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
                  title={t('Buka')}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ScrollArea>
  );
}

export interface InboxMentionsTabProps {
  mentionItems: NotificationItem[];
  onItemJump: (item: any) => void;
}

export function InboxMentionsTab({ mentionItems, onItemJump }: InboxMentionsTabProps) {
  const { t } = useTranslation();
  return (
    <ScrollArea className="flex-1 h-full">
      {mentionItems.length === 0 ? (
        <div className="py-16 px-4 flex flex-col items-center justify-center text-center">
          <div className="size-12 rounded-2xl bg-info/10 border border-info/20 flex items-center justify-center text-info-text mb-3 shadow-2xs">
            <AtSign className="w-6 h-6 stroke-[2]" />
          </div>
          <h3 className="text-sm font-bold text-foreground">{t('Belum Ada Sebutan')}</h3>
          <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
            {t('Saat seseorang menyebut Anda dengan @mention, obrolan tersebut akan terkumpul di sini.')}
          </p>
        </div>
      ) : (
        <div className="p-2 space-y-1.5">
          {mentionItems.map((n) => (
            <div
              key={n.id}
              onClick={() => onItemJump(n)}
              className={cn(
                'group p-3 rounded-xl border transition-all cursor-pointer flex items-start gap-3 relative shadow-2xs',
                !n.isRead
                  ? 'bg-info/5 border-info/30 hover:border-info/50'
                  : 'bg-card hover:bg-muted/40 border-border/50'
              )}
            >
              <CommunityAvatar
                name={n.actorName}
                imageUrl={n.actorAvatar}
                size={36}
                variant="squircle"
                className="rounded-[10px]"
              />

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <DisplayNameText name={n.actorName} userId={n.actorId} className="text-xs font-bold text-foreground truncate" />
                  <span className="text-xss text-muted-foreground whitespace-nowrap">
                    {dayjs(n.createdAt).fromNow()}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xss text-info-text font-medium mt-0.5">
                  <span className="truncate">{n.hubName || t('Colony')}</span>
                  <span>•</span>
                  <span className="truncate">#{n.channelName || 'general'}</span>
                </div>

                <p className="text-xs text-foreground/90 mt-1 line-clamp-2 leading-relaxed">
                  {n.summary || n.title}
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-1 self-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="h-7 w-7 text-muted-foreground hover:text-primary cursor-pointer"
                  title={t('Buka')}
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </ScrollArea>
  );
}
