import React, { useState, useMemo } from 'react';
import { Inbox } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover';
import { Button } from '@/shared/ui/button';
import { CountBadge } from '@/shared/ui/badge';
import { LAYOUT_SIZES } from '@/core/constants/layout';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/shared/ui/tooltip';
import { useNotifications } from '@/shared/hooks/notifications/use-notifications';
import { NotificationItem } from '@/shared/contracts/notifications/notification';;
import { useCallLogs } from '@/shared/hooks/calls/use-call-logs';
import { CallLogItem } from '@/shared/contracts/calls/index';;
import { useCalendarEvents } from '@/shared/hooks/calendar/use-calendar-events';
import { CalendarEvent } from '@/shared/contracts/calendar/index';;
import { useAssignments } from '@/shared/hooks/assignments/use-assignments';
import { AssignmentItem } from '@/shared/contracts/assignments/assignment';;
import { countUnreadNotifications } from '@/features/inbox/domain/usecases/count-unread-notifications';
import { countUnreadMentions } from '@/features/inbox/domain/usecases/count-unread-mentions';
import { filterCallLogs } from '@/features/inbox/domain/usecases/filter-call-logs';
import { isTaskCompleted } from '@/features/inbox/domain/usecases/is-task-completed';
import type { Colony } from '@/core/types';
import type { FriendMember } from '@/features/friends/index';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import {
  InboxPopoverHeader,
  type InboxTab,
} from '@/features/inbox/presentation/components/inbox-popover-header';
import { InboxUnreadTab, InboxMentionsTab } from '@/features/inbox/presentation/components/inbox-notification-tabs';
import { InboxCallsTab } from '@/features/inbox/presentation/components/inbox-calls-tab';
import { InboxScheduledTab } from '@/features/inbox/presentation/components/inbox-scheduled-tab';

export type { InboxTab } from '@/features/inbox/presentation/components/inbox-popover-header';

export interface InboxPopoverProps {
  notifications?: NotificationItem[];
  unreadNotifCount?: number;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onDeleteNotification?: (id: string) => void;
  onClearAllNotifications?: () => void;
  onJumpToNotification?: (item: any) => void;
  callLogs?: CallLogItem[];
  friends?: FriendMember[];
  colonies?: Colony[];
  onStartCall?: (friend: FriendMember, isVideo?: boolean) => void;
  calendarEvents?: CalendarEvent[];
  assignments?: AssignmentItem[];
  className?: string;
  triggerClassName?: string;
}

export function InboxPopover({
  notifications: propNotifications,
  unreadNotifCount: propUnreadCount,
  onMarkNotificationRead: propMarkRead,
  onMarkAllNotificationsRead: propMarkAllRead,
  onDeleteNotification: propDeleteNotif,
  onClearAllNotifications: propClearAllNotifs,
  onJumpToNotification,
  callLogs: propCallLogs,
  friends = [],
  onStartCall,
  calendarEvents: propCalendarEvents,
  assignments: propAssignments,
  className,
  triggerClassName,
}: InboxPopoverProps) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<InboxTab>('unread');
  const [callsFilter, setCallsFilter] = useState<'all' | 'missed'>('all');
  const [showUnreadBadges, setShowUnreadBadges] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem('anticeil_user_settings');
      if (raw) {
        const p = JSON.parse(raw);
        if (p?.notifications?.enableUnreadBadges === false) return false;
      }
    } catch {}
    return true;
  });

  React.useEffect(() => {
    const onSettingsUpdate = (e: any) => {
      const flag = e?.detail?.notifications?.enableUnreadBadges;
      if (typeof flag === 'boolean') {
        setShowUnreadBadges(flag);
      } else {
        try {
          const raw = localStorage.getItem('anticeil_user_settings');
          if (raw) setShowUnreadBadges(JSON.parse(raw)?.notifications?.enableUnreadBadges !== false);
        } catch {}
      }
    };
    window.addEventListener('anticeil_user_settings_updated', onSettingsUpdate);
    return () => window.removeEventListener('anticeil_user_settings_updated', onSettingsUpdate);
  }, []);

  const internalNotifs = useNotifications();
  const internalCalls = useCallLogs();
  const internalCalendar = useCalendarEvents();
  const internalAssignments = useAssignments();

  const notifications = propNotifications ?? internalNotifs.notifications;
  const onMarkNotificationRead = propMarkRead ?? internalNotifs.handleMarkAsRead;
  const onMarkAllNotificationsRead = propMarkAllRead ?? internalNotifs.handleMarkAllAsRead;
  const onDeleteNotification = propDeleteNotif ?? internalNotifs.handleDeleteNotification;
  const onClearAllNotifications = propClearAllNotifs ?? internalNotifs.handleClearAllNotifications;

  const callLogs = propCallLogs ?? internalCalls.calls;
  const calendarEvents = propCalendarEvents ?? internalCalendar.events;
  const assignments = propAssignments ?? internalAssignments.assignments;

  const unreadCount = propUnreadCount ?? countUnreadNotifications(notifications);
  const mentionsCount = useMemo(
    () => countUnreadMentions(notifications),
    [notifications]
  );
  const missedCallsCount = useMemo(
    () => filterCallLogs(callLogs, 'missed').length,
    [callLogs]
  );

  const pendingTasksCount = useMemo(
    () => assignments.filter((a) => !isTaskCompleted(a)).length,
    [assignments]
  );

  const totalBadgeCount = unreadCount + missedCallsCount;

  const unreadItems = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  const mentionItems = useMemo(
    () => notifications.filter((n) => n.type === 'mention'),
    [notifications]
  );

  const filteredCalls = useMemo(() => {
    return filterCallLogs(callLogs, callsFilter);
  }, [callLogs, callsFilter]);

  const handleItemJump = (item: any) => {
    setIsOpen(false);
    if (onJumpToNotification) {
      onJumpToNotification(item);
    } else {
      window.dispatchEvent(
        new CustomEvent('anticeil_jump_to_channel', {
          detail: {
            colonyId: item.colonyId || 'anticeil',
            channelId: item.channelId,
            messageId: item.messageId,
          },
        })
      );
    }
  };

  const handleCallback = (call: CallLogItem, isVideo: boolean = false) => {
    setIsOpen(false);
    const peerMatch = friends.find(
      (f) => f.id === call.peerId || f.name.toLowerCase() === call.peerName.toLowerCase()
    );
    if (peerMatch && onStartCall) {
      onStartCall(peerMatch, isVideo);
    } else {
      window.dispatchEvent(
        new CustomEvent('anticeil_start_call', {
          detail: {
            peerId: call.peerId,
            peerName: call.peerName,
            isVideo,
          },
        })
      );
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <Tooltip delayDuration={150}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                'h-8 w-8 transition-colors cursor-pointer relative',
                totalBadgeCount > 0
                  ? 'text-foreground'
                  : isOpen
                  ? 'text-foreground bg-accent'
                  : 'text-foreground/70 hover:text-foreground hover:bg-accent/60',
                triggerClassName
              )}
              aria-label={t('Kotak Masuk (Inbox)')}
            >
              <Inbox className="w-4 h-4" />
              {showUnreadBadges && (
                <CountBadge
                  count={totalBadgeCount > 9 ? '9+' : totalBadgeCount}
                  size="sm"
                  placement="corner"
                  className="-top-0.5 -right-0.5 bottom-auto border border-card"
                />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={6} className="font-semibold text-xs">
          {t('Kotak Masuk (Inbox)')}
        </TooltipContent>
      </Tooltip>

      <PopoverContent
        side="bottom"
        align="end"
        sideOffset={8}
        className={cn(
          LAYOUT_SIZES.POPOVER_INBOX,
          'p-0 bg-card border border-border text-foreground shadow-2xl rounded-2xl select-none z-50 flex flex-col overflow-hidden',
          className
        )}
      >
        <InboxPopoverHeader
          unreadCount={unreadCount}
          notificationsCount={notifications.length}
          mentionsCount={mentionsCount}
          missedCallsCount={missedCallsCount}
          pendingTasksCount={pendingTasksCount}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          onClearAllNotifications={onClearAllNotifications}
          onClose={() => setIsOpen(false)}
        />

        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {activeTab === 'unread' && (
            <InboxUnreadTab
              unreadItems={unreadItems}
              onItemJump={handleItemJump}
              onMarkRead={onMarkNotificationRead}
              onDelete={onDeleteNotification}
            />
          )}

          {activeTab === 'mentions' && (
            <InboxMentionsTab
              mentionItems={mentionItems}
              onItemJump={handleItemJump}
            />
          )}

          {activeTab === 'calls' && (
            <InboxCallsTab
              callsFilter={callsFilter}
              setCallsFilter={setCallsFilter}
              missedCallsCount={missedCallsCount}
              filteredCalls={filteredCalls}
              onCallback={handleCallback}
            />
          )}

          {activeTab === 'scheduled' && (
            <InboxScheduledTab
              calendarEvents={calendarEvents}
              assignments={assignments}
              isTaskCompleted={isTaskCompleted}
            />
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
