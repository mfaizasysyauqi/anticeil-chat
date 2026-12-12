import React from 'react';
import { MessageSquare } from 'lucide-react';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import { MessageRequestsView } from '@/shared/ui/message-requests/message-requests-view';;
import { NotificationsView } from '@/shared/ui/notifications/notifications-view';;
import type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';
import { ChatHomeAiView } from '@/features/chat/presentation/components/main-view/chat-home-ai-view';
import { ChatHomeCalendarView } from '@/features/chat/presentation/components/main-view/chat-home-calendar-view';
import { ChatHomeHubView } from '@/features/chat/presentation/components/main-view/chat-home-hub-view';
import { useChatHomeLaunch } from '@/features/chat/presentation/components/main-view/use-chat-home-launch';

export const ChatHomeViews: React.FC<ChatHomeViewsProps> = (props) => {
  const {
    isAiCommandCenterView,
    isFriendsView,
    renderFriendsMainPage,
    isMessageRequestsView,
    messageRequests,
    handleAcceptMessageRequest,
    handleIgnoreMessageRequest,
    handleReportSpamMessageRequest,
    setIsMobileChannelsOpen,
    onOpenSidebar,
    isNotificationsView,
    notifications,
    notificationsLoadError,
    refetchNotifications,
    handleMarkAllNotificationsRead,
    handleMarkNotificationRead,
    handleJumpToNotification,
    isCalendarView,
    isAssignmentsView,
    isCallsView,
    isAppsView,
    isShopView,
    isQuestsView,
    isColoniesView,
    currentUser,
    t,
  } = props;

  const handleOpenNav = onOpenSidebar || (() => setIsMobileChannelsOpen(true));
  const handleLaunchStandalone = useChatHomeLaunch(props);

  if (isAiCommandCenterView) {
    return (
      <ChatHomeAiView
        props={props}
        onOpenNav={handleOpenNav}
        onLaunchStandalone={handleLaunchStandalone}
      />
    );
  }

  if (isFriendsView) {
    return <>{renderFriendsMainPage()}</>;
  }

  if (isMessageRequestsView) {
    return (
      <MessageRequestsView
        requests={messageRequests}
        onAccept={handleAcceptMessageRequest}
        onIgnore={handleIgnoreMessageRequest}
        onReportSpam={handleReportSpamMessageRequest}
        onOpenSidebar={handleOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
      />
    );
  }

  if (isNotificationsView) {
    return (
      <NotificationsView
        notifications={notifications}
        loadError={notificationsLoadError}
        onRetry={refetchNotifications}
        onMarkAllAsRead={handleMarkAllNotificationsRead}
        onMarkAsRead={handleMarkNotificationRead}
        onJumpToMessage={handleJumpToNotification}
        onOpenSidebar={handleOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        currentUserId={currentUser?.id}
      />
    );
  }

  if (isCalendarView) {
    return <ChatHomeCalendarView props={props} onOpenNav={handleOpenNav} />;
  }

  if (isAssignmentsView || isCallsView || isAppsView || isShopView || isQuestsView || isColoniesView) {
    return <ChatHomeHubView props={props} onOpenNav={handleOpenNav} />;
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground p-8 text-center select-none bg-background">
      <div className="w-16 h-16 rounded-3xl bg-muted/40 flex items-center justify-center mb-4">
        <MessageSquare className="w-8 h-8 opacity-40 text-foreground" />
      </div>
      <h3 className="text-base font-semibold text-foreground mb-1">
        {t('Tidak ada obrolan yang dipilih')}
      </h3>
      <p className="text-xs max-w-sm text-muted-foreground">
        {t('Pilih saluran atau teman dari panel sebelah kiri untuk mulai mengobrol.')}
      </p>
    </div>
  );
};

export type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';
