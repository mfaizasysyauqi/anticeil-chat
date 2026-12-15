import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import {
  availablePlatforms,
  type ConnectedPlatformItem,
} from '@/shared/contracts/user-settings/platforms';
import { PlatformLogo } from '@/shared/ui/platform-logo';
import { connectGitHubWithOAuth } from '@/shared/api/auth/github-oauth';
import { connectCreatorWithOAuth, isCreatorOAuthProvider } from '@/shared/api/auth/creator-oauth';
import { ConnectAppTokenDialog } from '@/shared/ui/user-settings/tabs/games-apps/connect-app-token-dialog';
import { ConnectMcpServerDialog } from '@/shared/ui/user-settings/tabs/games-apps/connect-mcp-server-dialog';
import {
  mcpServersApi,
  type McpServerDto,
} from '@/shared/api/user-settings/mcp-servers-api';
import {
  gamesAppsApi,
  type UserConnectionItem,
} from '@/shared/api/user-settings/games-apps-api';

interface ConnectedAppsConnectionsProps {
  userConnections: UserConnectionItem[];
  setUserConnections: Dispatch<SetStateAction<UserConnectionItem[]>>;
  isConnecting: boolean;
  setIsConnecting: Dispatch<SetStateAction<boolean>>;
}

export function ConnectedAppsConnections({
  userConnections,
  setUserConnections,
  isConnecting,
  setIsConnecting,
}: ConnectedAppsConnectionsProps) {
  const { t } = useTranslation();
  const [tokenPlatform, setTokenPlatform] = useState<ConnectedPlatformItem | null>(null);
  const [mcpServers, setMcpServers] = useState<McpServerDto[]>([]);
  const [isMcpDialogOpen, setIsMcpDialogOpen] = useState(false);
  const [testingMcpId, setTestingMcpId] = useState<string | null>(null);

  useEffect(() => {
    mcpServersApi
      .list()
      .then(setMcpServers)
      .catch(() => {});
  }, []);

  const handleTestMcp = async (id: string) => {
    setTestingMcpId(id);
    try {
      const updated = await mcpServersApi.test(id);
      setMcpServers((prev) => prev.map((server) => (server.id === id ? updated : server)));
      toast.success(t('Server MCP terhubung: {{count}} tool ditemukan.', { count: updated.tools.length }));
    } catch (err) {
      const message = err instanceof Error ? err.message : undefined;
      toast.error(message || t('Gagal menghubungi server MCP.'));
    } finally {
      setTestingMcpId(null);
    }
  };

  const handleRemoveMcp = async (id: string) => {
    await mcpServersApi.remove(id);
    setMcpServers((prev) => prev.filter((server) => server.id !== id));
    toast.success(t('Server MCP dihapus.'));
  };

  return (
    <div id="connected-connections" className="scroll-mt-6 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {t('Hubungkan Aplikasi')}
        </h2>
        <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
          {t(
            "These are accounts from other platforms. Connecting them here can unlock new features on Anticeil, like the ability to share what you're currently listening to, get paid safely and securely, and more.",
          )}
        </p>
      </div>

      {/* Add a new connection */}
      <div className="space-y-3">
        <div className="text-xs font-bold label-caps text-muted-foreground">
          {t('Hubungkan aplikasi baru')}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {availablePlatforms.map((p) => {
            const isConnected = userConnections.some(
              (c) => c.platformId === p.id,
            );
            return (
              <button
                key={p.id}
                type="button"
                disabled={isConnecting}
                onClick={async () => {
                  if (isConnecting) return;
                  if (isConnected) {
                    toast.info(t('{{platform}} sudah terhubung.', { platform: p.name }));
                    return;
                  }
                  if (p.connectMode === 'token') {
                    setTokenPlatform(p);
                    return;
                  }
                  setIsConnecting(true);
                  try {
                    let accountName = p.name;
                    if (p.connectMode === 'oauth_creator' && isCreatorOAuthProvider(p.id)) {
                      const res = await connectCreatorWithOAuth(p.id);
                      accountName = res.accountName || p.name;
                    } else {
                      const res = await connectGitHubWithOAuth();
                      accountName = res.login || p.name;
                    }
                    const refreshed = await gamesAppsApi.getUserConnections();
                    setUserConnections(refreshed);
                    toast.success(
                      t('Akun {{platform}} (@{{login}}) terverifikasi & terhubung via OAuth!', {
                        platform: p.name,
                        login: accountName,
                      }),
                    );
                  } catch (err) {
                    const message = err instanceof Error ? err.message : undefined;
                    toast.error(
                      message || t('Gagal menghubungkan {{platform}} via OAuth.', { platform: p.name }),
                    );
                  } finally {
                    setIsConnecting(false);
                  }
                }}
                className={cn(
                  'h-10 px-3.5 rounded-xl border border-border/70 flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer shadow-sm relative group',
                  isConnected
                    ? 'bg-success/10 border-success/60 text-foreground'
                    : 'bg-card hover:bg-muted/40 hover:border-border',
                )}
                title={t(p.description)}
              >
                <PlatformLogo platformId={p.id} className="size-4 text-foreground" />
                <span>
                  {isConnecting
                    ? t('Menyambung...')
                    : isConnected
                    ? `${p.name} (${t('Terhubung')})`
                    : p.connectMode === 'oauth_github'
                      ? `${t('Hubungkan')} ${p.name} OAuth`
                      : `${t('Hubungkan')} ${p.name}`}
                </span>
                {isConnected && (
                  <span className="size-2 rounded-full bg-success" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setIsMcpDialogOpen(true)}
          className="w-full h-10 px-3.5 rounded-xl border border-dashed border-border/70 flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-all cursor-pointer"
        >
          <Plus className="size-4" />
          {t('Tambahkan Server MCP')}
        </button>

        {mcpServers.length > 0 && (
          <div className="space-y-2">
            {mcpServers.map((server) => (
              <div
                key={server.id}
                className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-foreground truncate">{server.name}</div>
                  <div className="text-2xs text-muted-foreground truncate">
                    {server.url} • {t('{{count}} tool', { count: server.tools?.length || 0 })}
                  </div>
                  {server.lastError && (
                    <div className="text-2xs text-destructive truncate">{server.lastError}</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleTestMcp(server.id)}
                    disabled={testingMcpId === server.id}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer disabled:opacity-50"
                    title={t('Tes koneksi')}
                  >
                    <RefreshCw
                      className={cn('size-3.5', testingMcpId === server.id && 'animate-spin')}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRemoveMcp(server.id)}
                    className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-muted/40 transition-colors cursor-pointer"
                    title={t('Hapus server')}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Active Connections List */}
      <div className="space-y-3 pt-2">
        <div className="text-xs font-bold label-caps text-muted-foreground">
          {t('{{count}} aplikasi terhubung', { count: userConnections.length })}
        </div>

        <div className="space-y-3">
          {userConnections.map((conn) => (
            <div
              key={conn.id}
              className="rounded-2xl border border-border/80 bg-card p-4 space-y-4"
            >
              {/* Top Header Row with Icon, Names, and X button */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-full bg-brand-github text-scrim-foreground flex items-center justify-center shadow-sm border border-border/60">
                    <PlatformLogo platformId={conn.platformId || 'github'} className="size-5 text-scrim-foreground" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-foreground">
                      {conn.accountName}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {conn.platformName}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await gamesAppsApi.removeConnection(conn.id);
                    setUserConnections((prev) =>
                      prev.filter((c) => c.id !== conn.id),
                    );
                    toast.success(
                      t('Aplikasi {{platform}} diputuskan', { platform: conn.platformName }),
                    );
                  }}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                  title={t('Disconnect')}
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Switches inside connection card */}
              <div className="space-y-3 pt-2 border-t border-border/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {t('Display on profile')}
                  </span>
                  <Switch
                    checked={conn.displayOnProfile}
                    onCheckedChange={async (checked) => {
                      await gamesAppsApi.toggleConnectionField(conn.id, 'displayOnProfile', checked);
                      setUserConnections((prev) =>
                        prev.map((c) =>
                          c.id === conn.id
                            ? { ...c, displayOnProfile: checked }
                            : c,
                        ),
                      );
                      toast.success(
                        checked
                          ? t('Tampilkan {{platform}} di profil', { platform: conn.platformName })
                          : t('Sembunyikan {{platform}} dari profil', { platform: conn.platformName }),
                      );
                    }}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {t('Tampilkan {{platform}} sebagai status Anda', { platform: conn.platformName })}
                  </span>
                  <Switch
                    checked={conn.displayStatus}
                    onCheckedChange={async (checked) => {
                      await gamesAppsApi.toggleConnectionField(conn.id, 'displayStatus', checked);
                      setUserConnections((prev) =>
                        prev.map((c) =>
                          c.id === conn.id
                            ? { ...c, displayStatus: checked }
                            : c,
                        ),
                      );
                      toast.success(
                        checked
                          ? t('Status aktivitas {{platform}} aktif', { platform: conn.platformName })
                          : t('Status aktivitas {{platform}} nonaktif', { platform: conn.platformName }),
                      );
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConnectAppTokenDialog
        platform={tokenPlatform}
        onOpenChange={(open) => {
          if (!open) setTokenPlatform(null);
        }}
        onConnected={async () => {
          const refreshed = await gamesAppsApi.getUserConnections();
          setUserConnections(refreshed);
        }}
      />

      <ConnectMcpServerDialog
        open={isMcpDialogOpen}
        onOpenChange={setIsMcpDialogOpen}
        onSaved={(server) => setMcpServers((prev) => [server, ...prev])}
      />
    </div>
  );
}
