import React, { useMemo, useState } from 'react';
import { Search, Plug, Zap, Droplet, FolderPlus } from 'lucide-react';
import { PlatformLogo } from '@/features/user-settings/presentation/components/platform-logo';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { TwoPaneSettingsDialog, type SettingsNavGroup } from '@/shared/ui/two-pane-settings-dialog';
import { DewTopupPanel } from '@/shared/ui/dew-topup-dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { AiCreditsPanel } from '@/features/atlas-agent/presentation/components/ai-credits-dialog';
import type { AiCreditsStatus } from '@/features/atlas-agent/services/ai-credits-service';

interface ConnectorApp {
  id: string;
  name: string;
  desc: string;
  category: 'Developer';
  icon: React.ReactNode;
}

const CONNECTOR_APPS: ConnectorApp[] = [
  {
    id: 'github',
    name: 'GitHub',
    desc: 'Cari kode, issue, dan pull request di repositori Anda melalui GitHub OAuth.',
    category: 'Developer',
    icon: <PlatformLogo platformId="github" className="w-5 h-5 text-foreground" />,
  },
];

export type AtlasAddonsSection = 'connectors' | 'ai-credits' | 'dew';

export interface AtlasAddonsDialogsProps {
  isCreateProjectOpen: boolean;
  onCloseCreateProject: () => void;
  onCreateProject: (name: string, description: string) => void;
  manageModalSection: AtlasAddonsSection | null;
  onCloseManageModal: () => void;
  onSelectSection?: (section: AtlasAddonsSection) => void;
  creditsStatus?: AiCreditsStatus;
  connectedApps: string[];
  connectingAppId?: string | null;
  githubAccount?: { login?: string | null; avatarUrl?: string | null } | null;
  onToggleConnector: (appId: string) => void;
}

export function AtlasAddonsDialogs({
  isCreateProjectOpen,
  onCloseCreateProject,
  onCreateProject,
  manageModalSection,
  onCloseManageModal,
  onSelectSection,
  creditsStatus,
  connectedApps,
  connectingAppId,
  githubAccount,
  onToggleConnector,
}: AtlasAddonsDialogsProps) {
  const { t } = useTranslation();
  const [projectName, setProjectName] = useState('');
  const [projectDesc, setProjectDesc] = useState('');
  const [appSearch, setAppSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | 'Developer'>('Semua');
  const activeSection: AtlasAddonsSection = manageModalSection ?? 'connectors';

  const navGroups: SettingsNavGroup[] = [
    {
      key: 'atlas-addons',
      title: t('Atlas Add-ons'),
      items: [
        {
          id: 'connectors',
          label: t('Connect Apps'),
          icon: <Plug className="w-4 h-4 shrink-0" />,
          badge: connectedApps.length > 0 ? (
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
              {connectedApps.length}
            </Badge>
          ) : undefined,
        },
        {
          id: 'ai-credits',
          label: t('Kredit AI & Saldo Dew'),
          icon: <Zap className="w-4 h-4 shrink-0" />,
          badge: creditsStatus && !creditsStatus.isUnlimited ? (
            <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
              {creditsStatus.remainingToday}
            </Badge>
          ) : undefined,
        },
        {
          id: 'dew',
          label: t('Isi Saldo Dew'),
          icon: <Droplet className="w-4 h-4 shrink-0" />,
        },
      ],
    },
  ];

  const filteredConnectors = useMemo(() => {
    const q = appSearch.trim().toLowerCase();
    return CONNECTOR_APPS.filter((app) => {
      const catMatch = selectedCategory === 'Semua' || app.category === selectedCategory;
      const qMatch = !q || app.name.toLowerCase().includes(q) || app.desc.toLowerCase().includes(q);
      return catMatch && qMatch;
    });
  }, [appSearch, selectedCategory]);

  return (
    <>
      <SmallDialog
        open={isCreateProjectOpen}
        onOpenChange={(open) => {
          if (!open) {
            setProjectName('');
            setProjectDesc('');
            onCloseCreateProject();
          }
        }}
        title={t('Buat Proyek Baru')}
        description={t('Kelompokkan percakapan dan instruksi khusus untuk proyek ini.')}
        icon={<FolderPlus className="w-5 h-5 text-primary" />}
        variant="default"
        confirmLabel={t('Buat Proyek')}
        onConfirm={() => {
          const trimmed = projectName.trim();
          if (!trimmed) {
            toast.error(t('Nama proyek wajib diisi'));
            return;
          }
          onCreateProject(trimmed, projectDesc.trim());
          setProjectName('');
          setProjectDesc('');
          onCloseCreateProject();
        }}
      >
        <div className="space-y-3 py-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Nama Proyek')}</label>
            <Input
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder={t('Contoh: Peluncuran Produk Q4')}
              autoFocus
              className="h-8 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">{t('Instruksi / Catatan (Opsional)')}</label>
            <Input
              value={projectDesc}
              onChange={(e) => setProjectDesc(e.target.value)}
              placeholder={t('Fokus pada riset pasar & dokumen...')}
              className="h-8 text-xs"
            />
          </div>
        </div>
      </SmallDialog>

      <TwoPaneSettingsDialog
        open={manageModalSection !== null}
        onOpenChange={(open) => {
          if (!open) {
            onCloseManageModal();
          }
        }}
        title={t('Atlas Add-Ons')}
        groups={navGroups}
        activeSection={activeSection}
        onSectionChange={(section) => onSelectSection?.(section as AtlasAddonsSection)}
        initialMobileView="detail"
      >
        {activeSection === 'connectors' && (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-foreground">{t('Connect Apps')}</h2>
                <p className="text-xs text-muted-foreground">
                  {t('Hubungkan aplikasi eksternal agar Atlas dapat mencari dan membantu pekerjaan Anda.')}
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground shrink-0">
                {t('{{count}} terhubung', { count: connectedApps.length })}
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={appSearch}
                onChange={(e) => setAppSearch(e.target.value)}
                placeholder={t('Cari aplikasi konektor...')}
                className="pl-8 h-9 text-xs bg-muted/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['Semua', 'Developer'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer border',
                    selectedCategory === cat
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-muted/50 text-muted-foreground border-border hover:text-foreground',
                  )}
                >
                  {t(cat)}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3">
              {filteredConnectors.map((app) => {
                const isConnected = connectedApps.includes(app.id);
                const isBusy = connectingAppId === app.id;
                const subtitle =
                  isConnected && app.id === 'github' && githubAccount?.login
                    ? t('Terhubung via OAuth sebagai @{{login}}', { login: githubAccount.login })
                    : t(app.desc);
                return (
                  <div
                    key={app.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-border bg-card/60 hover:bg-card transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-10 rounded-lg bg-muted/60 border border-border/60 flex items-center justify-center shrink-0">
                        {app.icon}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-foreground truncate">{app.name}</span>
                          {isConnected && (
                            <span className="inline-flex items-center gap-1 text-xss font-medium px-1.5 py-0.5 rounded-full bg-success/15 text-success-text border border-success/30">
                              <span className="size-1.5 rounded-full bg-success" />
                              {t('OAuth Aktif')}
                            </span>
                          )}
                        </div>
                        <div className="text-2xs text-muted-foreground line-clamp-1">{subtitle}</div>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isBusy}
                      variant={isConnected ? 'secondary' : 'outline'}
                      onClick={() => onToggleConnector(app.id)}
                      className="h-8 px-3 text-xs shrink-0 cursor-pointer"
                    >
                      {isBusy ? t('Menyambung...') : isConnected ? t('Putuskan') : t('Connect OAuth')}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeSection === 'ai-credits' && (
          <AiCreditsPanel status={creditsStatus} onTopUp={() => onSelectSection?.('dew')} />
        )}

        {activeSection === 'dew' && (
          <DewTopupPanel active={activeSection === 'dew'} />
        )}
      </TwoPaneSettingsDialog>
    </>
  );
}
