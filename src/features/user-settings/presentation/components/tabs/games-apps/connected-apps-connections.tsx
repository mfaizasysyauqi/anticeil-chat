import type { Dispatch, SetStateAction } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { availablePlatforms } from '@/features/user-settings/data/platforms';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';
import { connectGitHubWithOAuth } from '@/features/auth/data/datasources/github-oauth';
import {
  gamesAppsApi,
  type UserConnectionItem,
} from '@/features/user-settings/data/datasources/games-apps-api';

interface ConnectedAppsConnectionsProps {
  userConnections: UserConnectionItem[];
  setUserConnections: Dispatch<SetStateAction<UserConnectionItem[]>>;
  isConnecting: boolean;
  setIsConnecting: Dispatch<SetStateAction<boolean>>;
  pendingPlatformId: 'twitch' | 'youtube' | null;
  setPendingPlatformId: Dispatch<SetStateAction<'twitch' | 'youtube' | null>>;
  platformHandleInput: string;
  setPlatformHandleInput: Dispatch<SetStateAction<string>>;
}

export function ConnectedAppsConnections({
  userConnections,
  setUserConnections,
  isConnecting,
  setIsConnecting,
  pendingPlatformId,
  setPendingPlatformId,
  platformHandleInput,
  setPlatformHandleInput,
}: ConnectedAppsConnectionsProps) {
  const { t } = useTranslation();

  return (
    <div id="connected-connections" className="scroll-mt-6 space-y-5">
      <div>
        <h2 className="text-xl font-bold text-foreground">
          {t('Konektor')}
        </h2>
        <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
          {t(
            "These are accounts from other platforms. Connecting them here can unlock new features on Anticeil, like the ability to share what you're currently listening to, get paid safely and securely, and more.",
          )}
        </p>
      </div>

      {/* Add a new connection */}
      <div className="space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('Tambah konektor baru')}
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
                  if (p.id === 'twitch' || p.id === 'youtube') {
                    setPendingPlatformId(p.id);
                    setPlatformHandleInput('');
                    return;
                  }
                  setIsConnecting(true);
                  try {
                    const res = await connectGitHubWithOAuth();
                    const refreshed = await gamesAppsApi.getUserConnections();
                    setUserConnections(refreshed);
                    toast.success(
                      t('Akun {{platform}} (@{{login}}) terverifikasi & terhubung via OAuth!', {
                        platform: p.name,
                        login: res.login || 'GitHub',
                      }),
                    );
                  } catch (err: any) {
                    toast.error(
                      err?.message || t('Gagal menghubungkan {{platform}} via OAuth.', { platform: p.name }),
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
                <PlatformLogo platformId={p.id} className="w-4 h-4 text-foreground" />
                <span>
                  {isConnecting
                    ? t('Menyambung...')
                    : isConnected
                    ? `${p.name} (${t('Terhubung')})`
                    : p.id === 'github'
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

        {pendingPlatformId && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-xl border border-border bg-card max-w-lg">
            <Input
              value={platformHandleInput}
              onChange={(e) => setPlatformHandleInput(e.target.value)}
              placeholder={
                pendingPlatformId === 'twitch'
                  ? t('Username / URL Twitch (cth: shroud)')
                  : t('Handle / URL YouTube (cth: @MrBeast)')
              }
              className="h-9 text-xs"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                size="sm"
                disabled={isConnecting || !platformHandleInput.trim()}
                onClick={async () => {
                  setIsConnecting(true);
                  try {
                    await gamesAppsApi.addConnection({
                      platformId: pendingPlatformId,
                      accountName: platformHandleInput.trim(),
                      platformName: pendingPlatformId === 'twitch' ? 'Twitch' : 'YouTube',
                      icon: pendingPlatformId,
                      displayOnProfile: true,
                      displayStatus: true,
                    });
                    const refreshed = await gamesAppsApi.getUserConnections();
                    setUserConnections(refreshed);
                    setPendingPlatformId(null);
                    setPlatformHandleInput('');
                    toast.success(t('Akun berhasil terhubung & diverifikasi!'));
                  } catch (err: any) {
                    toast.error(err?.message || t('Gagal menghubungkan akun.'));
                  } finally {
                    setIsConnecting(false);
                  }
                }}
              >
                {t('Simpan')}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setPendingPlatformId(null)}
              >
                {t('Batal')}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Active Connections List */}
      <div className="space-y-3 pt-2">
        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('{{count}} konektor aktif', { count: userConnections.length })}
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
                    <PlatformLogo platformId={conn.platformId || 'github'} className="w-5 h-5 text-scrim-foreground" />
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
                      t('Konektor {{platform}} diputuskan', { platform: conn.platformName }),
                    );
                  }}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                  title={t('Disconnect')}
                >
                  <X className="w-4 h-4" />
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
    </div>
  );
}
