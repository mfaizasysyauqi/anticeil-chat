import { useChatHydration } from '@/features/chat/presentation/hooks/use-chat-hydration';
import { useFriendDmSync } from '@/features/chat/presentation/hooks/use-friend-dm-sync';
import type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';
import { useChatInitInvites } from '@/features/chat/presentation/hooks/use-chat-init-invites';
import { useChatInitChannelData } from '@/features/chat/presentation/hooks/use-chat-init-channel-data';
import { useChatInitColonySync } from '@/features/chat/presentation/hooks/use-chat-init-colony-sync';

export function useChatInitLoader(props: UseChatInitLoaderProps) {
  useChatHydration(props);
  useFriendDmSync(props);
  useChatInitInvites(props);
  useChatInitChannelData(props);
  useChatInitColonySync(props);
}

export type { UseChatInitLoaderProps } from '@/features/chat/presentation/hooks/chat-init-loader-types';
