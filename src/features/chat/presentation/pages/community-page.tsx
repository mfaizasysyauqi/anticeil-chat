import { ChatPageContent } from '@/features/chat/presentation/components/chat-page-content';
import { useColonyPageState } from '@/features/chat/presentation/hooks/use-colony-page-state';
import { AtlasAgentProvider } from '@/shared/ui/atlas/atlas-agent-context';

export function CommunityPage() {
  const pageProps = useColonyPageState();
  return (
    <AtlasAgentProvider>
      <ChatPageContent {...pageProps} />
    </AtlasAgentProvider>
  );
}

export { CommunityPage as ColonyPage };
export { CommunityPage as MessagesPage };
export default CommunityPage;

