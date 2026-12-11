import { callsApi } from '../datasources/calls-api';
import type { CallsRepository } from '../../domain/repositories/calls-repository';

export const callsRepository: CallsRepository = {
  getCallLogs: (params) => callsApi.getCallLogs(params),
  createCallLog: (log) => callsApi.createCallLog(log),
  deleteCallLog: (id) => callsApi.deleteCallLog(id),
};
