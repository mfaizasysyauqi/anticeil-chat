import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING } from '@/core/constants/layout';
import { AssignmentsView } from '@/shared/ui/assignments/assignments-view';;
import { CallsView } from '@/shared/ui/calls/calls-view';;
import { AntAppsView } from '@/features/ant-apps/index';
import { ColoniesView } from '@/shared/ui/colonies/colonies-view';;
import { ShopView } from '@/features/shop/index';
import { QuestsView } from '@/features/quests/index';
import type { ChatHomeViewsProps } from '@/features/chat/presentation/components/main-view/chat-home-views-props';

export function ChatHomeHubView({
  props,
  onOpenNav,
}: {
  props: ChatHomeViewsProps;
  onOpenNav: () => void;
}) {
  const {
    isAssignmentsView,
    assignments,
    colonies,
    unreadCounts,
    setActiveColonyId,
    setActiveChannelId,
    handleDeleteAssignment,
    handleUpdateAssignment,
    handleToggleComplete,
    currentUser,
    requireAuth,
    t,
    isCallsView,
    callLogs,
    friends,
    handleDeleteCallLog,
    handleStartDirectMessage,
    isAppsView,
    channels,
    members,
    socket,
    activeCallChannelId,
    handleLaunchAntApp,
    handleStartDM,
    isShopView,
    isQuestsView,
    setHomeView,
    isColoniesView,
    setIsCreateHubOpen,
    selectedAntAppId,
    setSelectedAntAppId,
    isAntAppOpen,
    setIsAntAppOpen,
  } = props;

  if (isAssignmentsView) {
    return (
      <AssignmentsView
        assignments={assignments}
        colonies={colonies}
        onOpenBoard={(colonyId, channelId) => {
          setActiveColonyId(colonyId);
          setActiveChannelId(channelId);
        }}
        onDeleteAssignment={handleDeleteAssignment}
        onUpdateAssignment={handleUpdateAssignment}
        onToggleComplete={(id) => {
          if (!currentUser && requireAuth) {
            requireAuth(
              () => handleToggleComplete(id),
              t('Tugas Saya'),
              t('Masuk ke Anticeil untuk mengelola dan menyelesaikan tugas.'),
            );
            return;
          }
          handleToggleComplete(id);
        }}
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
      />
    );
  }

  if (isCallsView) {
    return (
      <CallsView
        calls={callLogs}
        friends={friends.allFriends}
        colonies={colonies}
        onDeleteCall={handleDeleteCallLog}
        onStartCall={(friend) => {
          if (!currentUser && requireAuth) {
            requireAuth(
              () => handleStartDirectMessage(friend),
              t('Mulai Panggilan'),
              t('Masuk ke Anticeil untuk memulai panggilan suara atau video.'),
            );
            return;
          }
          handleStartDirectMessage(friend);
        }}
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
      />
    );
  }

  if (isAppsView) {
    return (
      <AntAppsView
        channels={channels}
        colonies={colonies}
        members={members}
        currentUser={currentUser}
        requireAuth={requireAuth}
        socket={socket}
        activeCallChannelId={activeCallChannelId}
        onLaunchAntApp={handleLaunchAntApp}
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        onStartDM={handleStartDM}
        setActiveColonyId={setActiveColonyId}
        setActiveChannelId={setActiveChannelId}
        selectedAntAppId={selectedAntAppId}
        setSelectedAntAppId={setSelectedAntAppId}
        isAntAppOpen={isAntAppOpen}
        setIsAntAppOpen={setIsAntAppOpen}
      />
    );
  }

  if (isShopView) {
    return (
      <ShopView
        currentUser={currentUser}
        requireAuth={requireAuth}
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        verticalPadding={CHANNEL_VERTICAL_PADDING}
        onNavigateSection={(sec) => setHomeView?.(sec as any)}
      />
    );
  }

  if (isQuestsView) {
    return (
      <QuestsView
        currentUser={currentUser}
        requireAuth={requireAuth}
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
        verticalPadding={CHANNEL_VERTICAL_PADDING}
        onNavigateShop={() => setHomeView?.('shop')}
        onLaunchAntApp={(appId) => handleLaunchAntApp(appId)}
      />
    );
  }

  if (isColoniesView) {
    return (
      <ColoniesView
        servers={colonies}
        unreadCounts={unreadCounts}
        currentUser={currentUser}
        requireAuth={requireAuth}
        onSelectServer={(colonyId) => {
          setActiveColonyId(colonyId);
          const firstCh = channels.find(
            (c) => (c.colonyId || 'anticeil') === colonyId && c.category === 'CHANNELS',
          );
          setActiveChannelId(firstCh?.id || '');
        }}
        onOpenCreateServer={() =>
          requireAuth(
            () => setIsCreateHubOpen(true),
            t('Buat Colony Komunitas'),
            t('Masuk ke Anticeil untuk membuat colony komunitas Anda sendiri.'),
          )
        }
        onOpenSidebar={onOpenNav}
        horizontalPadding={CHANNEL_HORIZONTAL_PADDING}
      />
    );
  }

  return null;
}
