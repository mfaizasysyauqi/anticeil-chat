import { useCallback, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

const SCHEDULE_KEY = ['atlas-schedule'] as const;

function normalizeScheduleData(response: AtlasScheduleListResponse): ScheduleData {
  return {
    schedules: Array.isArray(response.schedules) ? response.schedules : [],
    runs: Array.isArray(response.runs) ? response.runs : [],
    usage: response.usage || EMPTY_USAGE,
    planId: response.planId || 'free',
    planName: response.planName || 'Anticeil Free Tier',
    maxPromptChars: response.maxPromptChars || 4000,
  };
}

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
  const queryClient = useQueryClient();
  const [saveError, setSaveError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: SCHEDULE_KEY,
    queryFn: async () => normalizeScheduleData(await atlasScheduleApi.list()),
  });

  const mutation = useMutation({
    mutationFn: (action: () => Promise<AtlasScheduleListResponse>) => action(),
    onSuccess: (response) => {
      queryClient.setQueryData(SCHEDULE_KEY, normalizeScheduleData(response));
      setSaveError(null);
    },
    onError: () => setSaveError('Gagal menyimpan jadwal'),
  });

  const data = query.data ?? EMPTY_DATA;

  const refresh = useCallback(async () => {
    setSaveError(null);
    await query.refetch();
  }, [query]);

  const run = useCallback(
    async (action: () => Promise<AtlasScheduleListResponse>) => {
      try {
        await mutation.mutateAsync(action);
        return true;
      } catch {
        return false;
      }
    },
    [mutation],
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
    isLoading: query.isLoading || mutation.isPending,
    error: saveError ?? (query.isError ? 'Gagal memuat jadwal' : null),
    createSchedule,
    updateSchedule,
    deleteSchedule,
    toggleStatus,
    clearRuns,
    refresh,
  };
}
