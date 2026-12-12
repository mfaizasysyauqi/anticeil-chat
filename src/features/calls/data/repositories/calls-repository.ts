import { callsApi } from '@/shared/api/calls/calls-api';
import type { CallsRepository } from '@/shared/contracts/calls/calls-repository';

export const callsRepository: CallsRepository = {
  getCallLogs: (params) => callsApi.getCallLogs(params),
  createCallLog: (log) => callsApi.createCallLog(log),
  deleteCallLog: (id) => callsApi.deleteCallLog(id),
};
