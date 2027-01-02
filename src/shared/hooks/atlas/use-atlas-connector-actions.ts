import { toast } from 'sonner';
import {
  connectGitHubWithOAuth,
  disconnectGitHubOAuth,
  getActiveUserId,
} from '@/shared/api/auth/github-oauth';
import {
  connectCreatorWithOAuth,
  creatorProviderLabel,
  disconnectCreatorPlatform,
  isCreatorOAuthProvider,
} from '@/shared/api/auth/creator-oauth';
import {
  connectLocalChrome,
  disconnectLocalChrome,
} from '@/shared/api/atlas-agent/chrome-browser-desktop';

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

  const handleToggleCreator = async (appId: string) => {
    if (!isCreatorOAuthProvider(appId)) return;
    const isCurrentlyConnected = connectedApps.includes(appId);
    const label = creatorProviderLabel(appId);

    if (isCurrentlyConnected) {
      await disconnectCreatorPlatform(appId);
      persistApps(connectedApps.filter((id) => id !== appId));
      toast.success(t('Koneksi {{app}} diputus', { app: label }));
      return;
    }

    const res = await connectCreatorWithOAuth(appId);
    persistApps([...connectedApps.filter((id) => id !== appId), appId]);
    toast.success(
      t('{{app}} terhubung (@{{login}}) via OAuth!', {
        app: label,
        login: res.accountName || label,
      }),
    );
  };

  const handleToggleChromeBrowser = async () => {
    const isCurrentlyConnected = connectedApps.includes('chrome_browser');
    if (isCurrentlyConnected) {
      await disconnectLocalChrome();
      persistApps(connectedApps.filter((id) => id !== 'chrome_browser'));
      toast.success(t('Koneksi Chrome Browser lokal diputus'));
      return;
    }

    const info = await connectLocalChrome();
    persistApps([...connectedApps.filter((id) => id !== 'chrome_browser'), 'chrome_browser']);
    toast.success(
      t('{{browser}} lokal terhubung (port {{port}})! Siap untuk otomatisasi browser.', {
        browser: info.browserName,
        port: info.port,
      }),
    );
  };

  const handleToggleConnector = async (appId: string) => {
    if (connectingAppId) return;
    if (appId !== 'github' && appId !== 'chrome_browser' && !isCreatorOAuthProvider(appId)) return;
    setConnectingAppId(appId);

    try {
      if (appId === 'github') {
        await handleToggleGitHub();
      } else if (appId === 'chrome_browser') {
        await handleToggleChromeBrowser();
      } else {
        await handleToggleCreator(appId);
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
