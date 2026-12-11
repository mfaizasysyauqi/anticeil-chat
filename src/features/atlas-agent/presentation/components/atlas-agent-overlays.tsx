import type { ComponentProps, Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import { getActiveUserId, connectGitHubWithOAuth, disconnectGitHubOAuth } from '@/features/auth/data/datasources/github-oauth';
import type { AtlasAgentContextValue } from '@/features/atlas-agent/presentation/context/atlas-agent-context';
import type { AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import { AiCreditsPanel } from '@/features/atlas-agent/presentation/components/ai-credits-dialog';
import { AtlasAddonsDialogs, type AtlasAddonsSection } from '@/features/atlas-agent/presentation/components/atlas-prompt-addons';

type GithubAccount = { login?: string | null; avatarUrl?: string | null };

export interface AtlasAgentOverlaysProps {
  isCreditsDialogOpen: boolean;
  setIsCreditsDialogOpen: (open: boolean) => void;
  creditsStatus: ComponentProps<typeof AiCreditsPanel>['status'];
  isCreateProjectOpen: boolean;
  setIsCreateProjectOpen: (open: boolean) => void;
  contextValue: AtlasAgentContextValue | null;
  projects: AtlasProject[];
  setLocalProjects: Dispatch<SetStateAction<AtlasProject[]>>;
  setActiveProjectId: (id: string | null) => void;
  manageModalSection: AtlasAddonsSection | null;
  setManageModalSection: (section: AtlasAddonsSection | null) => void;
  connectedApps: string[];
  setConnectedApps: (apps: string[]) => void;
  connectingAppId: string | null;
  setConnectingAppId: (id: string | null) => void;
  githubAccount: GithubAccount | null;
  setGithubAccount: (account: GithubAccount | null) => void;
  currentUser?: { id?: string } | null;
}

export function AtlasAgentOverlays({
  isCreditsDialogOpen,
  setIsCreditsDialogOpen,
  creditsStatus,
  isCreateProjectOpen,
  setIsCreateProjectOpen,
  contextValue,
  projects,
  setLocalProjects,
  setActiveProjectId,
  manageModalSection,
  setManageModalSection,
  connectedApps,
  setConnectedApps,
  connectingAppId,
  setConnectingAppId,
  githubAccount,
  setGithubAccount,
  currentUser,
}: AtlasAgentOverlaysProps) {
  const { t } = useTranslation();

  const handleCreateProject = (name: string, description?: string) => {
    if (contextValue?.handleCreateProject) {
      contextValue.handleCreateProject(name, description);
    } else {
      const newProj: AtlasProject = { id: `proj_${Date.now()}`, name, description };
      const updated = [newProj, ...projects];
      setLocalProjects(updated);
      setActiveProjectId(newProj.id);
      try {
        localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
      } catch {}
    }
    toast.success(t('Proyek "{{name}}" dibuat', { name }));
  };

  const handleToggleConnector = async (appId: string) => {
    if (appId !== 'github' || connectingAppId) return;
    const isCurrentlyConnected = connectedApps.includes('github');
    const userId = getActiveUserId(currentUser?.id);
    setConnectingAppId('github');
    try {
      if (isCurrentlyConnected) {
        await disconnectGitHubOAuth(userId);
        setConnectedApps([]);
        setGithubAccount(null);
        try {
          localStorage.setItem('anticeil_atlas_connectors', JSON.stringify([]));
        } catch {}
        toast.success(t('Koneksi GitHub diputus'));
        return;
      }

      const res = await connectGitHubWithOAuth(userId);
      setConnectedApps(['github']);
      setGithubAccount({ login: res.login, avatarUrl: res.avatarUrl });
      try {
        localStorage.setItem('anticeil_atlas_connectors', JSON.stringify(['github']));
      } catch {}
      toast.success(
        t('GitHub terhubung (@{{login}}) via OAuth! MCP GitHub siap dipakai.', {
          login: res.login || 'GitHub',
        }),
      );
    } catch (err: any) {
      toast.error(err?.message || t('Gagal menghubungkan GitHub via OAuth.'));
    } finally {
      setConnectingAppId(null);
    }
  };

  return (
    <>
      <AtlasAddonsDialogs
        isCreateProjectOpen={isCreateProjectOpen}
        onCloseCreateProject={() => setIsCreateProjectOpen(false)}
        onCreateProject={handleCreateProject}
        manageModalSection={isCreditsDialogOpen ? 'ai-credits' : manageModalSection}
        connectedApps={connectedApps}
        connectingAppId={connectingAppId}
        githubAccount={githubAccount}
        creditsStatus={creditsStatus}
        onSelectSection={(section) => {
          setIsCreditsDialogOpen(section === 'ai-credits');
          setManageModalSection(section);
        }}
        onToggleConnector={handleToggleConnector}
        onCloseManageModal={() => {
          setIsCreditsDialogOpen(false);
          setManageModalSection(null);
        }}
      />
    </>
  );
}
