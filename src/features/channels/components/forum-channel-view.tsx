import { ForumThreadView } from './forum-thread-view';
import { ForumBoardView } from './forum-board-view';
import type { ForumChannelViewProps } from './forum-channel-view-types';

export type { ForumChannelViewProps } from './forum-channel-view-types';

export function ForumChannelView(props: ForumChannelViewProps) {
  if (props.activeThread) {
    return <ForumThreadView {...props} />;
  }
  return <ForumBoardView {...props} />;
}
