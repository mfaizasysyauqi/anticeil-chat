import { ArrowLeft } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { PlatformLogo } from '@/shared/ui/platform-logo';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { AiCreditsPanel } from '@/shared/ui/atlas/ai-credits-dialog.tsx';
import { AtlasByokPanel } from '@/shared/ui/atlas/atlas-byok-panel.tsx';
import { AtlasVoicePanel } from '@/shared/ui/atlas/atlas-voice-panel.tsx';
import { AtlasMemoryPanel } from '@/shared/ui/atlas/atlas-memory-panel.tsx';
import { AtlasSchedulePanel } from '@/shared/ui/atlas/atlas-schedule-panel.tsx';
import { AtlasSkillsSection } from '@/shared/ui/atlas/atlas-skills-section.tsx';
import { McpServersSection } from '@/shared/ui/user-settings/tabs/games-apps/mcp-servers-section';
import type { McpServerDto } from '@/shared/api/user-settings/mcp-servers-api';
import type { AtlasMemoryState } from '@/shared/hooks/atlas/use-atlas-memory.ts';
import type { AtlasScheduleState } from '@/shared/hooks/atlas/use-atlas-schedule.ts';
import {
  ATLAS_ADDONS_CONTENT_CLASS,
  ATLAS_ADDONS_FILL_CLASS,
  ATLAS_ADDONS_HEADER_CLASS,
  ATLAS_ADDON_SECTIONS,
} from '@/shared/ui/atlas/atlas-addons-constants.ts';
import { NotetakerPanel } from '@/features/notetaker';
import type { AiCreditsStatus } from '@/shared/api/atlas-agent/ai-credits-service';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';
import {
  availablePlatforms,
  type ConnectedPlatformItem,
} from '@/shared/contracts/user-settings/platforms';

export function AtlasAddonsPage({
  section,
  onBack,
  onOpenSidebar,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
  onConnectToken,
  memory,
  schedule,
  modelId,
  mcpServers,
  setMcpServers,
}: AtlasAddonsPageProps) {
  const { t } = useTranslation();
  const meta = ATLAS_ADDON_SECTIONS.find((item) => item.id === section) ?? ATLAS_ADDON_SECTIONS[0];

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0 bg-background">
      <header className={ATLAS_ADDONS_HEADER_CLASS}>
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
      </header>

      {meta.fillsHeight ? (
        <div className={ATLAS_ADDONS_FILL_CLASS}>
          <NotetakerPanel />
        </div>
      ) : (
        <div className={ATLAS_ADDONS_CONTENT_CLASS}>
          <AtlasAddonsSectionBody
            section={section}
            creditsStatus={creditsStatus}
            connectedApps={connectedApps}
            connectingAppId={connectingAppId}
            githubAccount={githubAccount}
            onToggleConnector={onToggleConnector}
            onConnectToken={onConnectToken}
            memory={memory}
            schedule={schedule}
            modelId={modelId}
            mcpServers={mcpServers}
            setMcpServers={setMcpServers}
          />
        </div>
      )}
    </div>
  );
}

export interface AtlasAddonsSectionBodyProps {
  section: AtlasAddonsSection;
  creditsStatus?: AiCreditsStatus;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
  onConnectToken?: (platform: ConnectedPlatformItem) => void;
  memory: AtlasMemoryState;
  schedule: AtlasScheduleState;
  modelId?: string;
  mcpServers: McpServerDto[];
  setMcpServers: Dispatch<SetStateAction<McpServerDto[]>>;
}

export function AtlasAddonsSectionBody({
  section,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
  onConnectToken,
  memory,
  schedule,
  modelId,
  mcpServers,
  setMcpServers,
}: AtlasAddonsSectionBodyProps) {
  const { t } = useTranslation();
  const meta = ATLAS_ADDON_SECTIONS.find((item) => item.id === section) ?? ATLAS_ADDON_SECTIONS[0];

  return (
    <>
      {section === 'skills' && <AtlasSkillsSection />}
      {section === 'connectors' && (
        <ConnectorsSection
          title={t(meta.label)}
          description={t(meta.description)}
          connectedApps={connectedApps}
          connectingAppId={connectingAppId}
          githubAccount={githubAccount}
          onToggleConnector={onToggleConnector}
          onConnectToken={onConnectToken}
          mcpServers={mcpServers}
          setMcpServers={setMcpServers}
        />
      )}
      {section === 'voice' && <AtlasVoicePanel />}
      {section === 'byok' && <AtlasByokPanel />}
      {section === 'ai-credits' && <AiCreditsPanel status={creditsStatus} />}
      {section === 'memory' && <AtlasMemoryPanel memory={memory} />}
      {section === 'schedule' && (
        <AtlasSchedulePanel schedule={schedule} modelId={modelId || ''} />
      )}
    </>
  );
}

function ConnectorsSection({
  title,
  description,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
  onConnectToken,
  mcpServers,
  setMcpServers,
}: {
  title: string;
  description: string;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
  onConnectToken?: (platform: ConnectedPlatformItem) => void;
  mcpServers: McpServerDto[];
  setMcpServers: Dispatch<SetStateAction<McpServerDto[]>>;
}) {
  const { t } = useTranslation();

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <p className="text-2xs text-muted-foreground">{description}</p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xs font-semibold text-muted-foreground label-caps">
          {t('Aplikasi')}
        </h3>
        <span className="text-2xs text-muted-foreground">
          {t('{{count}} terhubung', { count: connectedApps.length })}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {availablePlatforms.map((app) => {
          const isConnected = connectedApps.includes(app.id);
          const isBusy = connectingAppId === app.id;
          const isToken = app.connectMode === 'token';

          const subtitle =
            isConnected && app.id === 'github' && githubAccount?.login
              ? t('Terhubung via OAuth sebagai @{{login}}', { login: githubAccount.login })
              : t(app.description);

          return (
            <div
              key={app.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-3.5 py-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="size-9 rounded-md border border-border bg-muted/40 flex items-center justify-center shrink-0">
                  <PlatformLogo platformId={app.id} className="size-4" />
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
                onClick={() => (isToken ? onConnectToken?.(app) : onToggleConnector(app.id))}
                className="h-7 px-3 text-2xs shrink-0 cursor-pointer"
              >
                {isBusy
                  ? t('Menyambung...')
                  : isToken
                    ? isConnected
                      ? t('Kelola')
                      : t('Hubungkan')
                    : isConnected
                      ? t('Putuskan')
                      : t('Hubungkan')}
              </Button>
            </div>
          );
        })}
      </div>

      <McpServersSection servers={mcpServers} setServers={setMcpServers} />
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
  onConnectToken?: (platform: ConnectedPlatformItem) => void;
  memory: AtlasMemoryState;
  schedule: AtlasScheduleState;
  modelId?: string;
  mcpServers: McpServerDto[];
  setMcpServers: Dispatch<SetStateAction<McpServerDto[]>>;
}
