import dayjs from 'dayjs';
import type { CallLogItem, CallsTab } from '@/features/calls/domain/entities/index';

interface FilterCallLogsParams {
  calls: CallLogItem[];
  searchQuery: string;
  activeTab: CallsTab;
  filterDate: string;
}

export function filterCallLogs({
  calls,
  searchQuery,
  activeTab,
  filterDate,
}: FilterCallLogsParams): CallLogItem[] {
  return calls.filter((c) => {
    const matchesSearch =
      c.peerName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      Boolean(c.hubName && c.hubName.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;
    if (activeTab === 'missed' && c.type !== 'missed') return false;
    if (filterDate && dayjs(c.timestamp).format('YYYY-MM-DD') !== filterDate) return false;
    return true;
  });
}
