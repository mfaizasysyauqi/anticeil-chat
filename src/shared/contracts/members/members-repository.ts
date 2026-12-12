import type { ColonyMember } from './member';

export interface MembersRepository {
  getMembers: (_projectId?: string, colonyId?: string) => Promise<ColonyMember[]>;
}
