import type { ElementType } from 'react';
import { ArrowLeft, AudioLines, KeyRound, NotebookPen, Plug, Zap } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { PlatformLogo } from '@/shared/ui/platform-logo';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { AiCreditsPanel } from '@/shared/ui/atlas/ai-credits-dialog.tsx';
import { AtlasByokPanel } from '@/shared/ui/atlas/atlas-byok-panel.tsx';
import { AtlasVoicePanel } from '@/shared/ui/atlas/atlas-voice-panel.tsx';
import { NotetakerPanel } from '@/features/notetaker';
import { cn } from '@/shared/utils/index';
import type { AiCreditsStatus } from '@/shared/api/atlas-agent/ai-credits-service';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

interface ConnectorApp {
  id: string;
  name: string;
  desc: string;
}

const CONNECTOR_APPS: ConnectorApp[] = [
  {
    id: 'github',
    name: 'GitHub',
    desc: 'Cari kode, issue, dan pull request di repositori Anda melalui GitHub OAuth.',
  },
];

export function AtlasAddonsPage({
  section,
  onBack,
  onOpenSidebar,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
}: AtlasAddonsPageProps) {
  const { t } = useTranslation();

  const sectionMeta: Record<
    AtlasAddonsSection,
    { title: string; description: string; icon: ElementType }
  > = {
    connectors: {
      title: t('Connect Apps'),
      description: t('Hubungkan aplikasi eksternal agar Atlas dapat membantu pekerjaan Anda.'),
      icon: Plug,
    },
    notetaker: {
      title: t('Atlas Notetaker'),
      description: t('Catatan meeting, transkrip, dan ringkasan Atlas.'),
      icon: NotebookPen,
    },
    voice: {
      title: t('Suara Atlas'),
      description: t('Pilih dan atur suara yang dipakai Atlas.'),
      icon: AudioLines,
    },
    byok: {
      title: t('API Key Sendiri (BYOK)'),
      description: t('Gunakan API key milik Anda untuk model AI Atlas.'),
      icon: KeyRound,
    },
    'ai-credits': {
      title: t('Kredit AI & Saldo Dew'),
      description: t('Sisa kredit harian, saldo Dew, dan paket Anda.'),
      icon: Zap,
    },
  };

  const meta = sectionMeta[section];
  const SectionIcon = meta.icon;
  const isNotetaker = section === 'notetaker';

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 bg-background">
      <header className="h-12 shrink-0 border-b border-sidebar-border flex items-center gap-2 px-3 sm:px-4 bg-background">
        <SidebarNavToggle onClick={onOpenSidebar} />

        <Button
          variant="ghost"
          size="icon-sm"
          onClick={onBack}
          aria-label={t('Kembali')}
          title={t('Kembali')}
          className="cursor-pointer shrink-0"
        >
          <ArrowLeft className="size-4" />
        </Button>

        <SectionIcon className="size-4 text-muted-foreground shrink-0" />

        <span className="text-sm font-semibold text-foreground truncate">{meta.title}</span>
        <span className="hidden sm:inline text-2xs text-muted-foreground truncate">
          {meta.description}
        </span>
      </header>

      <div
        className={cn(
          'flex-1 min-h-0',
          isNotetaker ? 'flex flex-col overflow-hidden' : 'overflow-y-auto custom-scrollbar',
        )}
      >
        {isNotetaker ? (
          <NotetakerPanel />
        ) : (
          <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6">
            {section === 'connectors' && (
              <ConnectorsSection
                connectedApps={connectedApps}
                connectingAppId={connectingAppId}
                githubAccount={githubAccount}
                onToggleConnector={onToggleConnector}
              />
            )}
            {section === 'voice' && <AtlasVoicePanel />}
            {section === 'byok' && <AtlasByokPanel />}
            {section === 'ai-credits' && <AiCreditsPanel status={creditsStatus} />}
          </div>
        )}
      </div>
    </div>
  );
}

function ConnectorsSection({
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
}: {
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xs font-semibold text-foreground">{t('Aplikasi')}</h2>
        <span className="text-2xs text-muted-foreground">
          {t('{{count}} terhubung', { count: connectedApps.length })}
        </span>
      </div>

      {CONNECTOR_APPS.map((app) => {
        const isConnected = connectedApps.includes(app.id);
        const isBusy = connectingAppId === app.id;

        const subtitle =
          isConnected && app.id === 'github' && githubAccount?.login
            ? t('Terhubung via OAuth sebagai @{{login}}', { login: githubAccount.login })
            : t(app.desc);

        return (
          <div
            key={app.id}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="size-9 rounded-md border border-border bg-muted/40 flex items-center justify-center shrink-0">
                <PlatformLogo platformId={app.id} className="size-4 text-foreground" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-foreground truncate">
                    {app.name}
                  </span>
                  {isConnected && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success/10 px-1.5 py-0.5 text-xss font-medium text-success-text">
                      <span className="size-1.5 rounded-full bg-success" />
                      {t('Aktif')}
                    </span>
                  )}
                </div>
                <p className="text-2xs text-muted-foreground line-clamp-1">{subtitle}</p>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant={isConnected ? 'outline' : 'default'}
              disabled={isBusy}
              onClick={() => onToggleConnector(app.id)}
              className="h-7 px-3 text-2xs shrink-0 cursor-pointer"
            >
              {isBusy ? t('Menyambung...') : isConnected ? t('Putuskan') : t('Hubungkan')}
            </Button>
          </div>
        );
      })}
    </section>
  );
}

export interface AtlasAddonsPageProps {
  section: AtlasAddonsSection;
  onBack: () => void;
  onOpenSidebar?: () => void;
  creditsStatus?: AiCreditsStatus;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
}
