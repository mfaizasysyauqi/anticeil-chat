export type ColonyInvitation = {
  id: string;
  colonyId?: string;
  colonyName?: string;
  colonyDescription?: string;
  colonyIconUrl?: string;
  inviterId?: string;
  inviterName?: string;
  inviterUsername?: string;
  inviterAvatar?: string;
  membersCount?: number;
  createdAt?: string;
  serverId?: string;
  serverName?: string;
  serverDescription?: string;
  serverIconUrl?: string;
};

export type ServerInvitation = ColonyInvitation;
export type LegacyServerInvitation = {
  id: string;
  serverId: string;
  serverName: string;
  serverDescription?: string;
  serverIconUrl?: string;
  inviterName: string;
  inviterUsername?: string;
  inviterAvatar?: string;
  createdAt?: string;
  membersCount?: number;
};
