import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { X } from 'lucide-react';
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
import { McpServersSection } from '@/shared/ui/user-settings/tabs/games-apps/mcp-servers-section';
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

  useEffect(() => {
    mcpServersApi
      .list()
      .then(setMcpServers)
      .catch(() => {});
  }, []);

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
                <PlatformLogo platformId={p.id} className="size-4" />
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

        <McpServersSection servers={mcpServers} setServers={setMcpServers} />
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
                  <div className="size-9 rounded-full bg-muted/60 border border-border/60 flex items-center justify-center shadow-sm">
                    <PlatformLogo platformId={conn.platformId || 'github'} className="size-5" />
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
    </div>
  );
}
