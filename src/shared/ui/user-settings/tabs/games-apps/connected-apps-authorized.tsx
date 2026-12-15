import { useState, type Dispatch, type SetStateAction } from 'react';
import { Check, Search, ChevronDown, ExternalLink, MoreHorizontal } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/shared/ui/dropdown-menu';
import { cn, sanitizeHref } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { hasPlatformLogo, PlatformLogo } from '@/shared/ui/platform-logo';
import {
  gamesAppsApi,
  type AuthorizedAppDetail,
} from '@/shared/api/user-settings/games-apps-api';

const MEDIA_URL_PATTERN = /^(https?:\/\/|\/|data:image\/)/i;

function AuthorizedAppIcon({ icon }: { icon?: string }) {
  const value = (icon || '').trim();
  if (!value) return null;

  if (MEDIA_URL_PATTERN.test(value)) {
    return <img src={value} alt="" className="size-full rounded-xl object-cover" />;
  }

  if (hasPlatformLogo(value)) {
    return <PlatformLogo platformId={value} className="size-5" />;
  }

  return <span className="text-xl leading-none">{value}</span>;
}

interface ConnectedAppsAuthorizedProps {
  authorizedApps: AuthorizedAppDetail[];
  setAuthorizedApps: Dispatch<SetStateAction<AuthorizedAppDetail[]>>;
}

export function ConnectedAppsAuthorized({
  authorizedApps,
  setAuthorizedApps,
}: ConnectedAppsAuthorizedProps) {
  const { t } = useTranslation();
  const [authorizedAppSearch, setAuthorizedAppSearch] = useState('');
  const [expandedAppAbout, setExpandedAppAbout] = useState<
    Record<string, boolean>
  >({});
  const [expandedAppPerms, setExpandedAppPerms] = useState<
    Record<string, boolean>
  >({});

  return (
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
        <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none mt-0.5" />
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
                    <div className="size-10 rounded-xl bg-muted border border-border/60 flex items-center justify-center text-xl shadow-inner overflow-hidden">
                      <AuthorizedAppIcon icon={app.icon} />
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
                        <MoreHorizontal className="size-4" />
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
                        'size-4 text-muted-foreground transition-transform duration-200',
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
                            <ExternalLink className="size-3 inline" />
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
                        'size-4 text-muted-foreground transition-transform duration-200',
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
                          <Check className="size-3.5 text-success-text shrink-0" />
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
  );
}
