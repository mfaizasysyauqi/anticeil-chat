import type { Colony, ColonyChannel } from '@/core/types';
import { useChannelModals } from '@/shared/hooks/channels/use-channel-modals';
import { ChannelSettingsDialog } from '@/shared/ui/channels/channel-settings-dialog';;
import { CallStage } from '@/shared/ui/voice-call-stage/call-stage';;
import { clearChannelWatchCache } from '@/shared/ui/voice-activities/hooks/use-youtube-player';
import { AuthRequiredDialog } from '@/shared/ui/auth/auth-required-dialog';
import { QrAuthApprovalDialog } from '@/shared/ui/auth/qr-auth-approval-dialog';
import { UserBadgesModalController } from '@/shared/ui/badges/user-badges-modal';;
import { AppOverlayController } from '@/features/overlay/index';
import { CommunityWelcomeDialog } from '@/shared/ui/community-welcome-dialog';
import { canManageColony } from '@/shared/utils/colonies/colony-permissions';

export function CallAndOverlaySection({
  channelModals,
  members,
  isCallPiP,
  activeCallChannelId,
  selectedActivityAppId,
  channels,
  activeChannel,
  activeColony,
  currentUser,
  currentUserName,
  isPlusOrAbove,
  socket,
  setIsActivityOpen,
  setSelectedActivityAppId,
  setActiveChannelId,
  setIsCallPiP,
  setActiveCallChannelId,
  navigate,
  isAuthRequiredOpen,
  setIsAuthRequiredOpen,
  handleGoogleSignIn,
  handleMicrosoftSignIn,
  onOktaSignIn,
  onGuestLogin,
  onDevMockLogin,
  onSsoLogin,
  authFeatureInfo,
  filteredMessages,
  isMuted,
  setIsMuted,
  isDeafened,
  setIsDeafened,
  handleSendMessage,
  handleDisconnectCall,
  handleOpenUserSettings,
  isOnboardingWelcomeOpen,
  setIsOnboardingWelcomeOpen,
}: {
  channelModals: ReturnType<typeof useChannelModals>;
  members: any[];
  isCallPiP: boolean;
  activeCallChannelId: string | null;
  selectedActivityAppId: string | null;
  channels: ColonyChannel[];
  activeChannel: ColonyChannel | null;
  activeColony: Colony | null;
  currentUser: any;
  currentUserName: string;
  isPlusOrAbove: boolean;
  socket: any;
  setIsActivityOpen: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedActivityAppId?: (id: string | null) => void;
  setActiveChannelId: (id: string) => void;
  setIsCallPiP: (pip: boolean) => void;
  setActiveCallChannelId: (id: string | null) => void;
  navigate: (path: string) => void;
  isAuthRequiredOpen: boolean;
  setIsAuthRequiredOpen: (open: boolean) => void;
  handleGoogleSignIn: () => void;
  handleMicrosoftSignIn?: () => void;
  onOktaSignIn?: () => void;
  onGuestLogin?: (nickname: string) => void;
  onDevMockLogin?: (userIndex: number) => void;
  onSsoLogin?: (email: string) => void;
  authFeatureInfo: { title?: string; desc?: string };
  filteredMessages: any[];
  isMuted: boolean;
  setIsMuted?: (muted: boolean) => void;
  isDeafened: boolean;
  setIsDeafened?: (deafened: boolean) => void;
  handleSendMessage?: (e?: React.FormEvent, customContent?: string) => Promise<void> | void;
  handleDisconnectCall?: () => void;
  handleOpenUserSettings?: (section?: string) => void;
  isOnboardingWelcomeOpen: boolean;
  setIsOnboardingWelcomeOpen: (open: boolean) => void;
}) {
  return (
    <>
      {Boolean(channelModals.channelForSettings) && (
        <ChannelSettingsDialog
          categories={channelModals.categories}
          channel={channelModals.channelForSettings}
          activeColony={activeColony}
          channels={channels}
          members={members}
          isOpen={!!channelModals.channelForSettings}
          canDeleteChannel={canManageColony(activeColony, currentUser)}
          onClose={() => channelModals.setChannelForSettings(null)}
          onUpdateChannel={channelModals.handleUpdateChannelSettings}
          onDeleteChannel={(ch) => {
            channelModals.setChannelForSettings(null);
            channelModals.handleOpenDeleteChannel(ch, { stopPropagation: () => {} } as any);
          }}
          onOpenWebhooks={(chId) => {
            setActiveChannelId(chId);
            channelModals.setIsWebhookDialogOpen(true);
          }}
        />
      )}

      {(isCallPiP || Boolean(activeCallChannelId && activeChannel?.id !== activeCallChannelId)) &&
        (Boolean(activeCallChannelId) || Boolean(selectedActivityAppId)) &&
        (() => {
          const pipChannel =
            (activeCallChannelId ? channels.find((c) => c.id === activeCallChannelId) : null) ||
            activeChannel;
          if (!pipChannel) return null;
          return (
            <CallStage
              channel={pipChannel}
              activeColony={activeColony}
              currentUser={currentUser}
              isPlusOrAbove={isPlusOrAbove}
              socket={socket}
              isCallActive={true}
              isPiP={true}
              initialAppId={null}
              onToggleActivity={(open) => setIsActivityOpen((prev) => (typeof open === 'boolean' ? open : !prev))}
              onActivityChange={(appId) => setSelectedActivityAppId?.(appId)}
              onTogglePiP={() => {
                const targetChannelId = activeCallChannelId || activeChannel?.id;
                if (targetChannelId) {
                  setActiveChannelId(targetChannelId);
                }
                setSelectedActivityAppId?.(null);
                setIsCallPiP(false);
                setIsActivityOpen(true);
                if (typeof window !== 'undefined') {
                  const url = new URL(window.location.href);
                  url.searchParams.delete('activity');
                  window.history.replaceState(null, '', url.toString());
                }
              }}
              onEndCall={() => {
                const channelToLeave = activeCallChannelId || activeChannel?.id;
                if (channelToLeave && socket) {
                  socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
                    channelId: channelToLeave,
                    action: 'ACTIVITY_STOP',
                    payload: {},
                  });
                  socket.emit('COMMUNITY_VOICE_CALL_LEAVE', { channelId: channelToLeave });
                }
                if (channelToLeave) {
                  clearChannelWatchCache(channelToLeave);
                }
                clearChannelWatchCache();
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('anticeil_activity_close', { detail: { channelId: channelToLeave } }));
                }
                setActiveCallChannelId(null);
                setIsActivityOpen(false);
                setIsCallPiP(false);
                setSelectedActivityAppId?.(null);
              }}
              onNavigateToBilling={() => navigate('/platform/billing')}
            />
          );
        })()}

      <AuthRequiredDialog
        isOpen={isAuthRequiredOpen}
        onClose={() => setIsAuthRequiredOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onMicrosoftSignIn={handleMicrosoftSignIn}
        onOktaSignIn={onOktaSignIn}
        onGuestLogin={onGuestLogin}
        onDevMockLogin={onDevMockLogin}
        onSsoLogin={onSsoLogin}
        featureTitle={authFeatureInfo.title}
        featureDescription={authFeatureInfo.desc}
      />

      <QrAuthApprovalDialog />

      <UserBadgesModalController currentUser={currentUser} />

      <AppOverlayController
        currentUser={currentUser}
        currentUserName={currentUserName}
        activeColony={activeColony}
        activeChannel={activeChannel}
        channels={channels}
        messages={filteredMessages}
        activeCallChannelId={activeCallChannelId}
        selectedActivityAppId={selectedActivityAppId}
        isMuted={isMuted}
        setIsMuted={setIsMuted}
        isDeafened={isDeafened}
        setIsDeafened={setIsDeafened}
        socket={socket}
        onSendQuickMessage={
          handleSendMessage ? (content) => handleSendMessage(undefined, content) : undefined
        }
        onReturnToCall={() => {
          const targetChannelId = activeCallChannelId || activeChannel?.id;
          if (targetChannelId) setActiveChannelId(targetChannelId);
          setIsCallPiP(false);
          setIsActivityOpen(true);
        }}
        onEndCall={
          handleDisconnectCall ||
          (() => {
            setActiveCallChannelId(null);
            setIsActivityOpen(false);
            setIsCallPiP(false);
            setSelectedActivityAppId?.(null);
          })
        }
        onSelectChannel={(chId) => {
          setActiveChannelId(chId);
        }}
        onOpenRegisteredGames={() => {
          handleOpenUserSettings?.('registered_games');
        }}
      />

      {activeColony && (
        <CommunityWelcomeDialog
          isOpen={isOnboardingWelcomeOpen}
          onClose={() => setIsOnboardingWelcomeOpen(false)}
          activeColony={activeColony}
          channels={channels}
        />
      )}
    </>
  );
}
