import { useState, useEffect } from 'react';
import {
  Check,
  Search,
  ChevronDown,
  ExternalLink,
  X,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { cn, sanitizeHref } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { availablePlatforms } from '../../../data/platforms';
import { PlatformLogo } from '../../platform-logo';
import { connectGitHubWithOAuth } from '@/features/auth/data/datasources/github-oauth';
import {
  gamesAppsApi,
  type AuthorizedAppDetail,
  type UserConnectionItem,
} from '@/features/user-settings/api/games-apps-api';

export type { AuthorizedAppDetail };

export interface ConnectedAppsSubtabProps {
  currentUserName?: string;
}

export function ConnectedAppsSubtab({
  currentUserName: _currentUserName,
}: ConnectedAppsSubtabProps) {
  const { t } = useTranslation();

  const [userConnections, setUserConnections] = useState<UserConnectionItem[]>([]);
  const [authorizedApps, setAuthorizedApps] = useState<AuthorizedAppDetail[]>([]);

  useEffect(() => {
    gamesAppsApi.getUserConnections().then(setUserConnections);
    gamesAppsApi.getAuthorizedApps().then(setAuthorizedApps);
  }, []);

  const [authorizedAppSearch, setAuthorizedAppSearch] = useState('');
  const [isConnecting, setIsConnecting] = useState(false);
  const [pendingPlatformId, setPendingPlatformId] = useState<'twitch' | 'youtube' | null>(null);
  const [platformHandleInput, setPlatformHandleInput] = useState('');
  const [expandedAppAbout, setExpandedAppAbout] = useState<
    Record<string, boolean>
  >({});
  const [expandedAppPerms, setExpandedAppPerms] = useState<
    Record<string, boolean>
  >({});

  return (
    <div className="space-y-8 divide-y divide-border/50">
      {/* SUB-SECTION 1: CONNECTIONS */}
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

      {/* SUB-SECTION 2: AUTHORIZED APPS */}
      <div id="connected-authorized-apps" className="scroll-mt-6 space-y-4 pt-6">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Authorized Apps')}
          </h2>
          <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
            {t(
              "These include third-party services you've given permission to access your Anticeil account. You can review what each app can do and revoke access anytime.",
            )}
          </p>
        </div>

        {/* Search Installed Apps */}
        <div className="relative pt-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none mt-0.5" />
          <Input
            type="text"
            placeholder={t('Search installed apps')}
            value={authorizedAppSearch}
            onChange={(e) => setAuthorizedAppSearch(e.target.value)}
            className="pl-9 h-9 text-xs bg-card border-border/80 text-foreground"
          />
        </div>

        {/* Authorized App Cards */}
        <div className="space-y-3">
          {authorizedApps
            .filter((a) =>
              a.name
                .toLowerCase()
                .includes(authorizedAppSearch.toLowerCase()),
            )
            .map((app) => {
              const isAboutOpen = expandedAppAbout[app.id] ?? false;
              const isPermsOpen = expandedAppPerms[app.id] ?? false;

              return (
                <div
                  key={app.id}
                  className="rounded-2xl border border-border/80 bg-card overflow-hidden transition-all"
                >
                  {/* App Header Row */}
                  <div className="p-4 flex items-center justify-between border-b border-border/40">
                    <div className="flex items-center gap-3">
                      <div className="size-10 rounded-xl bg-muted border border-border/60 flex items-center justify-center text-xl shadow-inner">
                        {app.icon}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-foreground">
                          {app.name}
                        </div>
                        <div className="text-2xs text-muted-foreground mt-0.5">
                          {t('Authorized on')} {app.authorizedDate}
                        </div>
                      </div>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          aria-label={t('Opsi Aplikasi')}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/40 transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuItem
                          onClick={() =>
                            setExpandedAppAbout((prev) => ({
                              ...prev,
                              [app.id]: !isAboutOpen,
                            }))
                          }
                        >
                          {isAboutOpen ? t('Tutup Info & Kebijakan') : t('Lihat Info & Kebijakan')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() =>
                            setExpandedAppPerms((prev) => ({
                              ...prev,
                              [app.id]: !isPermsOpen,
                            }))
                          }
                        >
                          {isPermsOpen ? t('Tutup Izin Akses') : t('Lihat Izin Akses')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={async () => {
                            await gamesAppsApi.deauthorizeApp(app.id);
                            setAuthorizedApps((prev) => prev.filter((a) => a.id !== app.id));
                            toast.success(t('Akses untuk {{name}} telah dicabut', { name: app.name }));
                          }}
                        >
                          {t('Cabut Akses App')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* About and Policies Accordion Row */}
                  <div className="border-b border-border/40">
                    <div
                      onClick={() =>
                        setExpandedAppAbout((prev) => ({
                          ...prev,
                          [app.id]: !isAboutOpen,
                        }))
                      }
                      className="p-3.5 flex items-center justify-between hover:bg-muted/20 cursor-pointer transition-colors"
                    >
                      <span className="text-xs font-semibold text-foreground">
                        {t('About and Policies')}
                      </span>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-muted-foreground transition-transform duration-200',
                          isAboutOpen && 'rotate-180',
                        )}
                      />
                    </div>

                    {isAboutOpen && (
                      <div className="px-4 pb-3.5 space-y-2 text-xs text-muted-foreground animate-in fade-in duration-150">
                        <p>{app.aboutInfo}</p>
                        {sanitizeHref(app.policiesUrl) && (
                          <div>
                            <a
                              href={sanitizeHref(app.policiesUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline font-medium inline-flex items-center gap-1"
                            >
                              {t('Terms & Privacy Policy')}
                              <ExternalLink className="w-3 h-3 inline" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Permissions Accordion Row */}
                  <div className="border-b border-border/40">
                    <div
                      onClick={() =>
                        setExpandedAppPerms((prev) => ({
                          ...prev,
                          [app.id]: !isPermsOpen,
                        }))
                      }
                      className="p-3.5 flex items-center justify-between hover:bg-muted/20 cursor-pointer transition-colors"
                    >
                      <div>
                        <span className="text-xs font-semibold text-foreground">
                          {t('Permissions')}
                        </span>
                        <div className="text-2xs text-muted-foreground mt-0.5">
                          {app.permissionsCount} {t('Permissions enabled')}
                        </div>
                      </div>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-muted-foreground transition-transform duration-200',
                          isPermsOpen && 'rotate-180',
                        )}
                      />
                    </div>

                    {isPermsOpen && (
                      <div className="px-4 pb-3.5 space-y-1.5 animate-in fade-in duration-150">
                        {app.permissionsList.map((perm, idx) => (
                          <div
                            key={idx}
                            className="flex items-center gap-2 text-xs text-foreground/80"
                          >
                            <Check className="w-3.5 h-3.5 text-success-text shrink-0" />
                            <span>{perm}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Deauthorize Button Footer */}
                  <div className="p-3.5 flex justify-end bg-muted/30">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await gamesAppsApi.deauthorizeApp(app.id);
                        setAuthorizedApps((prev) =>
                          prev.filter((a) => a.id !== app.id),
                        );
                        toast.success(t('Akses untuk {{name}} telah dicabut', { name: app.name }));
                      }}
                      className="text-destructive bg-destructive/10 hover:bg-destructive/20 border border-destructive/20 text-xs font-semibold px-4 h-8 rounded-lg cursor-pointer"
                    >
                      {t('Deauthorize')}
                    </Button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
