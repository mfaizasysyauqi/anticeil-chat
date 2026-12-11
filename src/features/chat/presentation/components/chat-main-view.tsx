import { ChatHomeViews, ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views';
import { ChatChannelView, ChatChannelViewProps } from '@/features/chat/presentation/components/main-view/chat-channel-view';

export type ChatMainViewProps = ChatHomeViewsProps & ChatChannelViewProps;

export function ChatMainView(props: ChatMainViewProps) {
  const isHomeView =
    props.isAiCommandCenterView ||
    props.isFriendsView ||
    props.isMessageRequestsView ||
    props.isNotificationsView ||
    props.isCalendarView ||
    props.isAssignmentsView ||
    props.isCallsView ||
    props.isAppsView ||
    props.isShopView ||
    props.isQuestsView ||
    props.isColoniesView;

  if (isHomeView) {
    return <ChatHomeViews {...props} />;
  }

  return <ChatChannelView {...props} />;
}
