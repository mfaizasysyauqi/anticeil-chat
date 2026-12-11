import type { UseChatMembersProps } from '@/features/chat/presentation/hooks/chat-members-types';
import { useChatMembersDirectory } from '@/features/chat/presentation/hooks/chat-members-directory';
import { useChatMembersDmActions } from '@/features/chat/presentation/hooks/chat-members-dm-actions';

export function useChatMembers(props: UseChatMembersProps) {
  const { currentUser } = props;

  const currentUserName =
    `${currentUser?.firstName || ''} ${currentUser?.lastName || ''}`.trim() ||
    currentUser?.email?.split('@')[0] ||
    'Pengguna Anticeil';

  const { displayMembers, allKnownMembers, isDmMode, activeDmUserId, activeDmMember } =
    useChatMembersDirectory(props);
  const {
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
  } = useChatMembersDmActions(props);

  return {
    currentUserName,
    displayMembers,
    handleStartDM,
    handleCloseDM,
    handleLeaveGroupDM,
    handleCreateGroupDM,
    handleAddMemberToGroupDM,
    allKnownMembers,
    isDmMode,
    activeDmUserId,
    activeDmMember,
  };
}

export type { UseChatMembersProps } from '@/features/chat/presentation/hooks/chat-members-types';
