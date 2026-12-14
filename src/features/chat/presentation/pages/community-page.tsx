import { useCallback } from 'react';
import { ChatPageContent } from '@/features/chat/presentation/components/chat-page-content';
import { useColonyPageState } from '@/features/chat/presentation/hooks/use-colony-page-state';
import { AtlasAgentProvider } from '@/shared/ui/atlas/atlas-agent-context';
import { CallSessionProvider } from '@/shared/ui/voice-call-stage/call-session-context';

export function CommunityPage() {
  const pageProps = useColonyPageState();
  const content = pageProps.contentProps;
  const callChannel = content.activeCallChannelId
    ? content.channels.find((channel) => channel.id === content.activeCallChannelId) ?? null
    : null;

  const handleToggleActivity = useCallback(
    (open?: boolean) => {
      content.setIsAntAppOpen((prev) => (typeof open === 'boolean' ? open : !prev));
    },
    [content.setIsAntAppOpen],
  );

  return (
    <AtlasAgentProvider>
      <CallSessionProvider
        channel={callChannel}
        activeColony={content.activeColony}
        currentUser={content.currentUser}
        isPlusOrAbove={content.isPlusOrAbove}
        socket={content.socket}
        initialAppId={content.selectedAntAppId}
        onToggleAntApp={handleToggleActivity}
        onAntAppChange={content.setSelectedAntAppId}
      >
        <ChatPageContent {...pageProps} />
      </CallSessionProvider>
    </AtlasAgentProvider>
  );
}

export { CommunityPage as ColonyPage };
export { CommunityPage as MessagesPage };
export default CommunityPage;
