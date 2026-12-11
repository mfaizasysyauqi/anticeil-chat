type CallLogFilter = 'all' | 'missed';

interface CallLogState {
  type: string;
}

export function filterCallLogs<T extends CallLogState>(
  callLogs: T[],
  filter: CallLogFilter,
): T[] {
  if (filter === 'missed') {
    return callLogs.filter((callLog) => callLog.type === 'missed');
  }
  return callLogs;
}

export type { CallLogFilter, CallLogState };
