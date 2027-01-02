import { ArrowLeft } from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { Button } from '@/shared/ui/button';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { AiCreditsPanel } from '@/shared/ui/atlas/ai-credits-dialog.tsx';
import { AtlasByokPanel } from '@/shared/ui/atlas/atlas-byok-panel.tsx';
import { AtlasVoicePanel } from '@/shared/ui/atlas/atlas-voice-panel.tsx';
import { AtlasMemoryPanel } from '@/shared/ui/atlas/atlas-memory-panel.tsx';
import { AtlasSchedulePanel } from '@/shared/ui/atlas/atlas-schedule-panel.tsx';
import { AtlasSkillsSection } from '@/shared/ui/atlas/atlas-skills-section.tsx';
import { AppConnectorGrid } from '@/shared/ui/app-connector-grid';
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
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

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

  const isDesktop = isTauriRuntime();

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

      <AppConnectorGrid
        entries={availablePlatforms.map((app) => {
          const isConnected = connectedApps.includes(app.id);
          const isBusy = connectingAppId === app.id;
          const needsDesktopInstall = Boolean(app.desktopOnly && !isDesktop);

          return {
            id: app.id,
            name: app.name,
            subtitle:
              isConnected && app.id === 'github' && githubAccount?.login
                ? t('Terhubung via OAuth sebagai @{{login}}', { login: githubAccount.login })
                : t(app.description),
            connected: isConnected,
            busy: isBusy,
            actionLabel: needsDesktopInstall
              ? t('Install di Desktop')
              : isBusy
                ? t('Menyambung...')
                : app.desktopOnly
                  ? isConnected
                    ? t('Putuskan')
                    : t('Install')
                  : app.connectMode === 'token'
                    ? isConnected
                      ? t('Kelola')
                      : t('Hubungkan')
                    : isConnected
                      ? t('Putuskan')
                      : t('Hubungkan'),
          };
        })}
        onAction={(appId) => {
          const app = availablePlatforms.find((item) => item.id === appId);
          if (!app) return;
          if (app.desktopOnly && !isDesktop) {
            window.open('https://anticeil.com/downloads/Anticeil-Desktop-x64.exe', '_blank', 'noopener,noreferrer');
            return;
          }
          if (app.connectMode === 'token') {
            onConnectToken?.(app);
          } else {
            onToggleConnector(app.id);
          }
        }}
      />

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
