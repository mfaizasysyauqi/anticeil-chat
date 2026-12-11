import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { api } from '@/core/network/api';
import {
  getActiveUserId,
  getGitHubConnectorStatus,
} from '@/features/auth/data/datasources/github-oauth';
import type { AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import { syncAiCreditsFromServer, type AiCreditsStatus } from '@/features/atlas-agent/services/ai-credits-service';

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
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  useEffect(() => {
    const userId = getActiveUserId(currentUser?.id);
    getGitHubConnectorStatus(userId)
      .then((status) => {
        const next = status.connected ? ['github'] : [];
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
    api
      .put('/v1/users/me/atlas-workspace', {
        projects,
        enabledSkills,
      })
      .then(() => {
        workspaceSyncFailedRef.current = false;
      })
      .catch(() => {
        if (workspaceSyncFailedRef.current) return;
        workspaceSyncFailedRef.current = true;
        toast.error(t('Gagal menyinkronkan proyek Atlas ke server'));
      });
  }, [projects, enabledSkills, t]);
}
