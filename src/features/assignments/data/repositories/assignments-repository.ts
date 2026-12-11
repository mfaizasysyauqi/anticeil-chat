import { assignmentsDatasource } from '../datasources/assignments-datasource';
import type { AssignmentsRepository } from '../../domain/repositories/assignments-repository';

export const assignmentsApi: AssignmentsRepository = {
  getAssignments: (channelId, colonyId) => assignmentsDatasource.getAssignments(channelId, colonyId),
  createAssignment: (data) => assignmentsDatasource.createAssignment(data),
  updateAssignment: (id, data) => assignmentsDatasource.updateAssignment(id, data),
  deleteAssignment: (id) => assignmentsDatasource.deleteAssignment(id),
};
