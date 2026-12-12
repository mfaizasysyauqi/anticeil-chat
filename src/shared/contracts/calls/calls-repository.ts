import type { CallLogItem } from './index';

export interface CallsRepository {
  getCallLogs: (params?: { page?: number; limit?: number; date?: string }) => Promise<CallLogItem[]>;
  createCallLog: (log: Partial<CallLogItem>) => Promise<{ success: boolean; id: string }>;
  deleteCallLog: (id: string) => Promise<{ success: boolean; id: string }>;
}
