import { Inbox, CheckCheck, X, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { CountBadge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';

export type InboxTab = 'unread' | 'mentions' | 'calls' | 'scheduled';

export interface InboxPopoverHeaderProps {
  unreadCount: number;
  notificationsCount: number;
  mentionsCount: number;
  missedCallsCount: number;
  pendingTasksCount: number;
  activeTab: InboxTab;
  setActiveTab: (tab: InboxTab) => void;
  onMarkAllNotificationsRead: () => void;
  onClearAllNotifications: () => void;
  onClose: () => void;
}

export function InboxPopoverHeader({
  unreadCount,
  notificationsCount,
  mentionsCount,
  missedCallsCount,
  pendingTasksCount,
  activeTab,
  setActiveTab,
  onMarkAllNotificationsRead,
  onClearAllNotifications,
  onClose,
}: InboxPopoverHeaderProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="p-3 px-4 border-b border-border/60 flex items-center justify-between bg-muted/20 shrink-0">
        <div className="flex items-center gap-2">
          <Inbox className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-bold text-foreground tracking-tight">{t('Kotak Masuk')}</h2>
        </div>

        <div className="flex items-center gap-1">
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={onMarkAllNotificationsRead}
              className="h-7 px-2 text-xs gap-1.5 text-muted-foreground hover:text-foreground cursor-pointer"
              title={t('Tandai semua telah dibaca')}
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span className="hidden sm:inline text-2xs font-medium">{t('Tandai Dibaca')}</span>
            </Button>
          )}
          {notificationsCount > 0 && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onClearAllNotifications}
              className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer rounded-lg"
              title={t('Hapus semua notifikasi')}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-7 w-7 text-muted-foreground hover:text-foreground cursor-pointer rounded-lg"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1 p-2 px-3 border-b border-border/50 bg-background/50 overflow-x-auto scrollbar-none shrink-0">
        <button
          onClick={() => setActiveTab('unread')}
          className={cn(
            'px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
            activeTab === 'unread'
              ? 'bg-accent text-accent-foreground font-bold shadow-2xs'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <span>{t('Belum Dibaca')}</span>
          <CountBadge count={unreadCount} size="sm" className="font-bold" />
        </button>

        <button
          onClick={() => setActiveTab('mentions')}
          className={cn(
            'px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
            activeTab === 'mentions'
              ? 'bg-accent text-accent-foreground font-bold shadow-2xs'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <span>@Mentions</span>
          {mentionsCount > 0 && (
            <span className="min-w-[16px] h-4 px-1 rounded-full bg-info-solid text-info-foreground text-[9px] font-bold flex items-center justify-center">
              {mentionsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('calls')}
          className={cn(
            'px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
            activeTab === 'calls'
              ? 'bg-accent text-accent-foreground font-bold shadow-2xs'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <span>{t('Panggilan')}</span>
          {missedCallsCount > 0 && (
            <span className="min-w-[16px] h-4 px-1 rounded-full bg-destructive-solid text-destructive-foreground text-[9px] font-bold flex items-center justify-center">
              {missedCallsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('scheduled')}
          className={cn(
            'px-2.5 py-1 rounded-[6px] text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 shrink-0',
            activeTab === 'scheduled'
              ? 'bg-accent text-accent-foreground font-bold shadow-2xs'
              : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
          )}
        >
          <span>{t('Terjadwal')}</span>
          {pendingTasksCount > 0 && (
            <span className="min-w-[16px] h-4 px-1 rounded-full bg-warning/20 text-warning-text text-[9px] font-bold flex items-center justify-center border border-warning/30">
              {pendingTasksCount}
            </span>
          )}
        </button>
      </div>
    </>
  );
}
