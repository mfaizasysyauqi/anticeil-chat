import React from 'react';
import { GroupDmMembersSidebar } from '@/shared/ui/channels/group-dm-members-sidebar';;;
import { ColonyMembersSidebar } from '@/shared/ui/members/colony-members-sidebar';
import type { Colony, ColonyChannel } from '@/core/types';

export interface MembersSidebarContentWrapperProps {
  isDmMode: boolean;
  activeDmUserId?: string | null;
  activeDmMember?: any;
  currentUser: any;
  colonies: Colony[];
  friends: any[];
  channels: ColonyChannel[];
  activeChannel: ColonyChannel | null;
  displayMembers: any[];
  handleCreateCallLog: (log: any) => void;
  setActiveColonyId: (id: string) => void;
  setIsMobileMembersOpen: (open: boolean) => void;
  setShowMemberList: (show: boolean) => void;
  setIsInviteOpen: (open: boolean) => void;
  handleStartDM: (m: any) => void;
  onAddMemberToGroup?: (memberId: string) => void;
  onLeaveGroup?: (channelId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export const MembersSidebarContentWrapper: React.FC<MembersSidebarContentWrapperProps> = ({
  isDmMode: _isDmMode,
  activeDmUserId: _activeDmUserId,
  activeDmMember: _activeDmMember,
  currentUser,
  colonies: _colonies,
  friends,
  activeChannel,
  displayMembers,
  handleCreateCallLog: _handleCreateCallLog,
  setActiveColonyId: _setActiveColonyId,
  setIsMobileMembersOpen,
  setShowMemberList,
  setIsInviteOpen,
  handleStartDM,
  onAddMemberToGroup,
  onLeaveGroup,
  t,
}) => {
  if (activeChannel?.isGroupDm) {
    return (
      <GroupDmMembersSidebar
        channel={activeChannel}
        members={friends}
        currentUser={currentUser}
        onAddMember={(memberId) => onAddMemberToGroup?.(memberId)}
        onLeaveGroup={(channelId) => onLeaveGroup?.(channelId)}
        onStartDM={handleStartDM}
        onClose={() => {
          setShowMemberList(false);
          setIsMobileMembersOpen(false);
        }}
        t={t}
      />
    );
  }

  return (
    <ColonyMembersSidebar
      colonyId={activeChannel?.colonyId}
      activeColony={_colonies.find((c) => c.id === activeChannel?.colonyId) || null}
      displayMembers={displayMembers}
      onInviteClick={() => setIsInviteOpen(true)}
      onStartDM={handleStartDM}
      t={t}
    />
  );
};
