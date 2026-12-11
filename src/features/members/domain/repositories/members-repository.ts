import type { ColonyMember } from '../entities/member';

export interface MembersRepository {
  getMembers: (_projectId?: string, colonyId?: string) => Promise<ColonyMember[]>;
}
