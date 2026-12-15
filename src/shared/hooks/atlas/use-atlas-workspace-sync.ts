import { useEffect, useRef } from 'react';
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

  useEffect(() => {
    const userId = getActiveUserId(currentUser?.id);

    Promise.all([
      getGitHubConnectorStatus(userId),
      getCreatorConnectorStatus('youtube').catch(() => null),
      gamesAppsApi.getUserConnections().catch(() => []),
    ])
      .then(([status, youtube, connections]) => {
        const next = Array.from(
          new Set([
            ...(status.connected ? ['github'] : []),
            ...(youtube?.connected ? ['youtube'] : []),
            ...connections.map((connection) => connection.platformId),
          ]),
        );
        setConnectedApps(next);
        setGithubAccount(status.connected ? { login: status.login, avatarUrl: status.avatarUrl } : null);
        try {
          localStorage.setItem('anticeil_atlas_connectors', JSON.stringify(next));
        } catch {}
      })
      .catch(() => {});

    syncAiCreditsFromServer().then(setCreditsStatus).catch(() => {});

    api
      .get<{ projects?: AtlasProject[]; enabledSkills?: string[] }>('/v1/users/me/atlas-workspace')
      .then((ws) => {
        if (!ws) return;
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
      })
      .catch(() => {})
      .finally(() => {
        workspaceHydratedRef.current = true;
      });
  }, [currentUser?.id, setProjects]);

  useEffect(() => {
    if (!workspaceHydratedRef.current) return;
    const payload = JSON.stringify({ projects, enabledSkills });
    if (payload === lastSyncedWorkspaceRef.current) return;

    const handle = window.setTimeout(() => {
      lastSyncedWorkspaceRef.current = payload;
      api
        .request('PUT', '/v1/users/me/atlas-workspace', { projects, enabledSkills })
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
