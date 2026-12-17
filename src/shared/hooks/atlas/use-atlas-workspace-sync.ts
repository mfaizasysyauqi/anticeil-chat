import { useEffect, useRef } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/core/errors';
import { api } from '@/core/network/api';
import {
  getActiveUserId,
  getGitHubConnectorStatus,
} from '@/shared/api/auth/github-oauth';
import { getCreatorConnectorStatus } from '@/shared/api/auth/creator-oauth';
import type { AtlasProject } from '@/shared/contracts/atlas-agent/index';
import { syncAiCreditsFromServer, type AiCreditsStatus } from '@/shared/api/atlas-agent/ai-credits-service';
import { gamesAppsApi } from '@/shared/api/user-settings/games-apps-api';

const WORKSPACE_SYNC_DEBOUNCE_MS = 1500;

export function useAtlasWorkspaceSync({
  currentUser,
  projects,
  setProjects,
  enabledSkills,
  setEnabledSkills,
  setConnectedApps,
  setGithubAccount,
  setCreditsStatus,
  t,
}: {
  currentUser: any;
  projects: AtlasProject[];
  setProjects: (projects: AtlasProject[]) => void;
  enabledSkills: string[];
  setEnabledSkills: (skills: string[]) => void;
  setConnectedApps: (apps: string[]) => void;
  setGithubAccount: (account: { login?: string | null; avatarUrl?: string | null } | null) => void;
  setCreditsStatus: (status: AiCreditsStatus) => void;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const workspaceHydratedRef = useRef(false);
  const workspaceSyncFailedRef = useRef(false);
  const lastSyncedWorkspaceRef = useRef('');
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const userId = getActiveUserId(currentUser?.id);

  const workspaceQuery = useQuery({
    queryKey: ['atlas-workspace', userId ?? ''],
    queryFn: async () => {
      const ws = await api.get<{ projects?: AtlasProject[]; enabledSkills?: string[] }>(
        '/v1/users/me/atlas-workspace',
      );
      return ws ?? null;
    },
  });

  const connectorsQuery = useQuery({
    queryKey: ['atlas-connectors', userId ?? ''],
    queryFn: async () => {
      const [status, youtube, connections] = await Promise.all([
        getGitHubConnectorStatus(userId),
        getCreatorConnectorStatus('youtube').catch(() => null),
        gamesAppsApi.getUserConnections().catch(() => []),
      ]);

      const next = Array.from(
        new Set([
          ...(status.connected ? ['github'] : []),
          ...(youtube?.connected ? ['youtube'] : []),
          ...connections.map((connection) => connection.platformId),
        ]),
      );

      return {
        next,
        github: status.connected
          ? { login: status.login, avatarUrl: status.avatarUrl }
          : null,
      };
    },
  });

  const creditsQuery = useQuery({
    queryKey: ['atlas-credits', userId ?? ''],
    queryFn: () => syncAiCreditsFromServer(),
  });

  const saveMutation = useMutation({
    mutationFn: (payload: { projects: AtlasProject[]; enabledSkills: string[] }) =>
      api.request('PUT', '/v1/users/me/atlas-workspace', payload),
  });

  const saveRef = useRef(saveMutation.mutateAsync);
  saveRef.current = saveMutation.mutateAsync;

  useEffect(() => {
    const ws = workspaceQuery.data;

    if (ws) {
      if (
        Array.isArray(ws.projects) &&
        (ws.projects.length > 0 || projectsRef.current.length === 0)
      ) {
        setProjects(ws.projects);
        try {
          localStorage.setItem('anticeil_atlas_projects', JSON.stringify(ws.projects));
        } catch {}
      }

      if (Array.isArray(ws.enabledSkills) && ws.enabledSkills.length > 0) {
        setEnabledSkills(ws.enabledSkills);
        try {
          localStorage.setItem('anticeil_atlas_enabled_skills', JSON.stringify(ws.enabledSkills));
        } catch {}
      }
    }

    if (workspaceQuery.isFetched) {
      workspaceHydratedRef.current = true;
    }
  }, [workspaceQuery.data, workspaceQuery.isFetched, setProjects, setEnabledSkills]);

  useEffect(() => {
    const data = connectorsQuery.data;
    if (!data) return;

    setConnectedApps(data.next);
    setGithubAccount(data.github);
    try {
      localStorage.setItem('anticeil_atlas_connectors', JSON.stringify(data.next));
    } catch {}
  }, [connectorsQuery.data, setConnectedApps, setGithubAccount]);

  useEffect(() => {
    if (creditsQuery.data) {
      setCreditsStatus(creditsQuery.data);
    }
  }, [creditsQuery.data, setCreditsStatus]);

  useEffect(() => {
    if (!workspaceHydratedRef.current) return;
    const payload = JSON.stringify({ projects, enabledSkills });
    if (payload === lastSyncedWorkspaceRef.current) return;

    const handle = window.setTimeout(() => {
      lastSyncedWorkspaceRef.current = payload;
      saveRef
        .current({ projects, enabledSkills })
        .then(() => {
          workspaceSyncFailedRef.current = false;
        })
        .catch((err: unknown) => {
          lastSyncedWorkspaceRef.current = '';
          const status = err instanceof ApiError ? err.status : 0;
          if (status === 429 || workspaceSyncFailedRef.current) return;
          workspaceSyncFailedRef.current = true;
          toast.error(t('Gagal menyinkronkan proyek Atlas ke server'));
        });
    }, WORKSPACE_SYNC_DEBOUNCE_MS);

    return () => window.clearTimeout(handle);
  }, [projects, enabledSkills, t]);
}
