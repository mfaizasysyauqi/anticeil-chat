import { toast } from 'sonner';
import {
  connectGitHubWithOAuth,
  disconnectGitHubOAuth,
  getActiveUserId,
} from '@/shared/api/auth/github-oauth';
import {
  connectCreatorWithOAuth,
  disconnectCreatorPlatform,
} from '@/shared/api/auth/creator-oauth';

const CONNECTORS_STORAGE_KEY = 'anticeil_atlas_connectors';

export function useAtlasConnectorActions({
  currentUser,
  connectedApps,
  setConnectedApps,
  connectingAppId,
  setConnectingAppId,
  setGithubAccount,
  t,
}: UseAtlasConnectorActionsOptions) {
  const persistApps = (apps: string[]) => {
    setConnectedApps(apps);
    try {
      localStorage.setItem(CONNECTORS_STORAGE_KEY, JSON.stringify(apps));
    } catch {}
  };

  const handleToggleGitHub = async () => {
    const isCurrentlyConnected = connectedApps.includes('github');
    const userId = getActiveUserId(currentUser?.id);

    if (isCurrentlyConnected) {
      await disconnectGitHubOAuth(userId);
      persistApps(connectedApps.filter((id) => id !== 'github'));
      setGithubAccount(null);
      toast.success(t('Koneksi GitHub diputus'));
      return;
    }

    const res = await connectGitHubWithOAuth(userId);
    persistApps([...connectedApps.filter((id) => id !== 'github'), 'github']);
    setGithubAccount({ login: res.login, avatarUrl: res.avatarUrl });
    toast.success(
      t('GitHub terhubung (@{{login}}) via OAuth! MCP GitHub siap dipakai.', {
        login: res.login || 'GitHub',
      }),
    );
  };

  const handleToggleYouTube = async () => {
    const isCurrentlyConnected = connectedApps.includes('youtube');

    if (isCurrentlyConnected) {
      await disconnectCreatorPlatform('youtube');
      persistApps(connectedApps.filter((id) => id !== 'youtube'));
      toast.success(t('Koneksi YouTube diputus'));
      return;
    }

    const res = await connectCreatorWithOAuth('youtube');
    persistApps([...connectedApps.filter((id) => id !== 'youtube'), 'youtube']);
    toast.success(
      t('YouTube terhubung (@{{login}}) via OAuth!', { login: res.accountName || 'YouTube' }),
    );
  };

  const handleToggleConnector = async (appId: string) => {
    if (connectingAppId || !['github', 'youtube'].includes(appId)) return;
    setConnectingAppId(appId);

    try {
      if (appId === 'youtube') {
        await handleToggleYouTube();
      } else {
        await handleToggleGitHub();
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : t('Gagal menghubungkan {{app}} via OAuth.', { app: appId });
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
