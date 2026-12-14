import { useCallback, useEffect, useState } from 'react';
import type {
  AtlasSchedule,
  AtlasScheduleRun,
  AtlasScheduleUsage,
} from '@/shared/contracts/atlas-agent/index';
import {
  atlasScheduleApi,
  type AtlasScheduleInput,
  type AtlasScheduleListResponse,
} from '@/shared/api/atlas-agent/atlas-schedule-api';

const EMPTY_USAGE: AtlasScheduleUsage = {
  activeCount: 0,
  maxItems: 3,
  runsToday: 0,
  maxRunsPerDay: 3,
  minIntervalMinutes: 1440,
};

interface ScheduleData {
  schedules: AtlasSchedule[];
  runs: AtlasScheduleRun[];
  usage: AtlasScheduleUsage;
  planId: string;
  planName: string;
  maxPromptChars: number;
}

const EMPTY_DATA: ScheduleData = {
  schedules: [],
  runs: [],
  usage: EMPTY_USAGE,
  planId: 'free',
  planName: 'Anticeil Free Tier',
  maxPromptChars: 4000,
};

export interface AtlasScheduleState extends ScheduleData {
  canCreate: boolean;
  isLoading: boolean;
  error: string | null;
  createSchedule: (input: AtlasScheduleInput) => Promise<boolean>;
  updateSchedule: (
    id: string,
    patch: Partial<AtlasScheduleInput> & { status?: 'active' | 'paused' },
  ) => Promise<boolean>;
  deleteSchedule: (id: string) => Promise<boolean>;
  toggleStatus: (id: string) => Promise<boolean>;
  clearRuns: () => Promise<boolean>;
  refresh: () => Promise<void>;
}

export function useAtlasSchedule(): AtlasScheduleState {
  const [data, setData] = useState<ScheduleData>(EMPTY_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((response: AtlasScheduleListResponse) => {
    setData({
      schedules: Array.isArray(response.schedules) ? response.schedules : [],
      runs: Array.isArray(response.runs) ? response.runs : [],
      usage: response.usage || EMPTY_USAGE,
      planId: response.planId || 'free',
      planName: response.planName || 'Anticeil Free Tier',
      maxPromptChars: response.maxPromptChars || 4000,
    });
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      apply(await atlasScheduleApi.list());
      setError(null);
    } catch {
      setError('Gagal memuat jadwal');
    } finally {
      setIsLoading(false);
    }
  }, [apply]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const run = useCallback(
    async (action: () => Promise<AtlasScheduleListResponse>) => {
      try {
        apply(await action());
        setError(null);
        return true;
      } catch {
        setError('Gagal menyimpan jadwal');
        return false;
      }
    },
    [apply],
  );

  const createSchedule = useCallback(
    (input: AtlasScheduleInput) => run(() => atlasScheduleApi.create(input)),
    [run],
  );

  const updateSchedule = useCallback(
    (id: string, patch: Partial<AtlasScheduleInput> & { status?: 'active' | 'paused' }) =>
      run(() => atlasScheduleApi.update(id, patch)),
    [run],
  );

  const deleteSchedule = useCallback(
    (id: string) => run(() => atlasScheduleApi.remove(id)),
    [run],
  );

  const toggleStatus = useCallback(
    (id: string) => {
      const schedule = data.schedules.find((item) => item.id === id);
      return updateSchedule(id, { status: schedule?.status === 'active' ? 'paused' : 'active' });
    },
    [data.schedules, updateSchedule],
  );

  const clearRuns = useCallback(() => run(() => atlasScheduleApi.clearRuns()), [run]);

  return {
    ...data,
    canCreate: data.usage.activeCount < data.usage.maxItems,
    isLoading,
    error,
    createSchedule,
    updateSchedule,
    deleteSchedule,
    toggleStatus,
    clearRuns,
    refresh,
  };
}
