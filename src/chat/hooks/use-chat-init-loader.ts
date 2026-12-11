import { useChatHydration } from './use-chat-hydration';
import { useFriendDmSync } from './use-friend-dm-sync';
import type { UseChatInitLoaderProps } from './chat-init-loader-types';
import { useChatInitInvites } from './use-chat-init-invites';
import { useChatInitChannelData } from './use-chat-init-channel-data';
import { useChatInitColonySync } from './use-chat-init-colony-sync';

export function useChatInitLoader(props: UseChatInitLoaderProps) {
  useChatHydration(props);
  useFriendDmSync(props);
  useChatInitInvites(props);
  useChatInitChannelData(props);
  useChatInitColonySync(props);
}

export type { UseChatInitLoaderProps } from './chat-init-loader-types';
