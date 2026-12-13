import { toast } from 'sonner';
import {
  connectGitHubWithOAuth,
  disconnectGitHubOAuth,
  getActiveUserId,
} from '@/shared/api/auth/github-oauth';

export function useAtlasConnectorActions({
  currentUser,
  connectedApps,
  setConnectedApps,
  connectingAppId,
  setConnectingAppId,
  setGithubAccount,
  t,
}: UseAtlasConnectorActionsOptions) {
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
    } catch (error) {
      const message = error instanceof Error ? error.message : t('Gagal menghubungkan GitHub via OAuth.');
      toast.error(message);
    } finally {
      setConnectingAppId(null);
    }
  };

  return { handleToggleConnector };
}

export interface UseAtlasConnectorActionsOptions {
  currentUser?: { id?: string } | null;
  connectedApps: string[];
  setConnectedApps: (apps: string[]) => void;
  connectingAppId: string | null;
  setConnectingAppId: (id: string | null) => void;
  setGithubAccount: (account: { login?: string | null; avatarUrl?: string | null } | null) => void;
  t: (key: string, params?: Record<string, any>) => string;
}
