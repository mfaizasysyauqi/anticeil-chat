import { membersDatasource } from '../datasources/members-datasource';
import {
  isProbeUser,
  mapColonyMemberRow,
  mapCommunityMemberRow,
  mapUserRow,
} from '@/shared/contracts/members/member-mappers';
import type { ColonyMember } from '@/shared/contracts/members/member';
import type { MembersRepository } from '@/shared/contracts/members/members-repository';

export const membersApi: MembersRepository = {
  async getMembers(_projectId?: string, colonyId?: string): Promise<ColonyMember[]> {
    try {
      if (colonyId && colonyId !== 'anticeil') {
        try {
          const colonyRes = await membersDatasource.getColonyMembers(colonyId);
          const colonyList = Array.isArray(colonyRes) ? colonyRes : colonyRes?.data || colonyRes?.members;
          if (Array.isArray(colonyList)) {
            return colonyList.map(mapColonyMemberRow);
          }
        } catch {
          return [];
        }
        return [];
      }

      const commRes = await membersDatasource.getCommunityMembers();
      const commList = Array.isArray(commRes) ? commRes : commRes?.data || commRes?.members;
      if (Array.isArray(commList) && commList.length > 0) {
        return commList.filter(isProbeUser).map(mapCommunityMemberRow);
      }
    } catch {}

    try {
      const res = await membersDatasource.getUsers();
      const usersList = Array.isArray(res) ? res : res?.data;
      if (Array.isArray(usersList) && usersList.length > 0) {
        return usersList.filter(isProbeUser).map(mapUserRow);
      }
    } catch {}
    return [];
  },
};
