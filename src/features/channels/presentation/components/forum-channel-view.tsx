import { ForumThreadView } from '@/features/channels/presentation/components/forum-thread-view';
import { ForumBoardView } from '@/features/channels/presentation/components/forum-board-view';
import type { ForumChannelViewProps } from '@/features/channels/presentation/components/forum-channel-view-types';

export type { ForumChannelViewProps } from '@/features/channels/presentation/components/forum-channel-view-types';

export function ForumChannelView(props: ForumChannelViewProps) {
  if (props.activeThread) {
    return <ForumThreadView {...props} />;
  }
  return <ForumBoardView {...props} />;
}
