import { ForumThreadView } from '@/shared/ui/channels/forum-thread-view';
import { ForumBoardView } from '@/shared/ui/channels/forum-board-view';
import type { ForumChannelViewProps } from '@/shared/ui/channels/forum-channel-view-types';

export type { ForumChannelViewProps } from '@/shared/ui/channels/forum-channel-view-types';

export function ForumChannelView(props: ForumChannelViewProps) {
  if (props.activeThread) {
    return <ForumThreadView {...props} />;
  }
  return <ForumBoardView {...props} />;
}
