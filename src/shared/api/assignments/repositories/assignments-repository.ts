import { assignmentsDatasource } from '@/shared/api/assignments/assignments-datasource';
import type { AssignmentsRepository } from '@/shared/contracts/assignments/assignments-repository';

export const assignmentsApi: AssignmentsRepository = {
  getAssignments: (channelId, colonyId) => assignmentsDatasource.getAssignments(channelId, colonyId),
  createAssignment: (data) => assignmentsDatasource.createAssignment(data),
  updateAssignment: (id, data) => assignmentsDatasource.updateAssignment(id, data),
  deleteAssignment: (id) => assignmentsDatasource.deleteAssignment(id),
};

