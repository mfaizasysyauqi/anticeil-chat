import { LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { AiCommandCenterView } from '@/shared/ui/atlas/atlas-agent-view';
import { messagesApi } from '@/features/chat/data/datasources/messages-api';
import type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';

export function ChatHomeAiView({
  props,
  onOpenNav,
  onLaunchStandalone,
}: {
  props: ChatHomeViewsProps;
  onOpenNav: () => void;
  onLaunchStandalone: (appId: string) => void;
}) {
  const {
    colonies,
    channels,
    members,
    friends,
    currentUser,
    requireAuth,
    handleStartDM,
    setActiveColonyId,
    setActiveChannelId,
    setHomeView,
  } = props;

  return (
    <AiCommandCenterView
      horizontalPadding={LAYOUT_PAGE_SPACING.HORIZONTAL}
      colonies={colonies}
      channels={channels}
      members={members}
      friends={friends}
      currentUser={currentUser}
      requireAuth={requireAuth}
      onOpenSidebar={onOpenNav}
      onLaunchStandalone={onLaunchStandalone}
      onLaunchActivity={onLaunchStandalone}
      onOpenApps={() => {
        setActiveChannelId('');
        setHomeView?.('apps');
      }}
      onSendMessageToChannel={async (channelId, content) => {
        return messagesApi.sendMessage(channelId, {
          content,
          senderId: currentUser?.id || 'me',
          senderName: currentUser?.name || currentUser?.username || 'Me',
          senderAvatar: currentUser?.imageUrl || null,
        });
      }}
      onSendDirectMessage={async (recipient, content) => {
        const target = members.find(
          (m) =>
            m.name?.toLowerCase().includes(recipient.toLowerCase()) ||
            m.username?.toLowerCase().includes(recipient.toLowerCase()),
        ) || { id: `dm_${recipient}`, name: recipient };
        handleStartDM(target as any);
        const dmId = currentUser?.id ? `dm-${currentUser.id}-${target.id}` : `dm-${target.id}`;
        return messagesApi.sendMessage(dmId, {
          content,
          senderId: currentUser?.id || 'me',
          senderName: currentUser?.name || currentUser?.username || 'Me',
          senderAvatar: currentUser?.imageUrl || null,
        });
      }}
      onNavigateToChannel={(colonyId, channelId) => {
        setActiveColonyId(colonyId);
        setActiveChannelId(channelId);
      }}
      onNavigateToDM={(memberId) => {
        const target = members.find((m) => m.id === memberId);
        if (target) handleStartDM(target);
      }}
    />
  );
}

